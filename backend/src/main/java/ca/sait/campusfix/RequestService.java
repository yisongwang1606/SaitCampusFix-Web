package ca.sait.campusfix;

import java.io.IOException;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.springframework.core.io.ClassPathResource;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.databind.json.JsonMapper;

@Service
public class RequestService {
    private final JdbcTemplate jdbc;
    private final NamedParameterJdbcTemplate named;
    private final ActorService actors;
    private final List<Map<String,Object>> examples;
    @SuppressWarnings("unchecked")
    RequestService(JdbcTemplate jdbc, ActorService actors, JsonMapper mapper) throws IOException {
        this.jdbc=jdbc; this.named=new NamedParameterJdbcTemplate(jdbc); this.actors=actors;
        try (var stream=new ClassPathResource("demo/requests.json").getInputStream()) { examples=mapper.readValue(stream,List.class); }
    }

    public List<Map<String,Object>> list(Actor actor) {
        String sql="select * from repair_requests";
        List<RepairRequest> rows=switch (actor.role()) {
            case "Reporter" -> jdbc.query(sql + " where reporter_id=? order by request_number",RepairRequest::from,actor.id());
            case "Technician" -> jdbc.query(sql + " where assignee_id=? order by request_number",RepairRequest::from,actor.id());
            case "Dispatcher" -> jdbc.query(sql + " order by request_number",RepairRequest::from);
            default -> throw ApiException.forbidden();
        };
        var events=events(rows.stream().map(RepairRequest::id).toList(),actor);
        return rows.stream().map(r -> view(r,actor,events.getOrDefault(r.id(),List.of()))).toList();
    }

    RepairRequest load(String id, Actor actor, boolean lock) {
        List<RepairRequest> rows=jdbc.query("select * from repair_requests where request_id=?" + (lock ? " for update" : ""),RepairRequest::from,id);
        if (rows.isEmpty() || !rows.getFirst().visibleTo(actor)) throw ApiException.missing();
        return rows.getFirst();
    }
    public Map<String,Object> get(String id,Actor actor) { return view(load(id,actor,false),actor); }
    private Map<String,Object> view(RepairRequest r,Actor actor) {
        return view(r,actor,events(List.of(r.id()),actor).getOrDefault(r.id(),List.of()));
    }
    private Map<String,Object> view(RepairRequest r,Actor actor,List<Map<String,Object>> history) {
        Map<String,Object> m=new LinkedHashMap<>();
        m.put("id",r.id()); m.put("title",r.title()); m.put("description",r.description());
        m.put("building",r.building()); m.put("room",r.room()); m.put("priority",r.priority());
        m.put("status",r.status()); m.put("revision",r.revision()); m.put("publicSummary",r.publicSummary());
        if (!actor.role().equals("Reporter")) {
            m.put("assigneeId",r.assigneeId() == null ? "" : r.assigneeId());
            m.put("repairNote",r.repairNote()); m.put("repairComplete",r.repairComplete());
        }
        if (actor.role().equals("Dispatcher")) { m.put("reporterId",r.reporterId()); m.put("verificationNote",r.verificationNote()); }
        m.put("updatedAt",r.updatedAt().toString()); m.put("history",history); return m;
    }
    private Map<String,List<Map<String,Object>>> events(List<String> ids,Actor actor) {
        Map<String,List<Map<String,Object>>> result=new HashMap<>();
        if (ids.isEmpty()) return result;
        String sql="select * from request_events where request_id in (:ids)" + (actor.role().equals("Reporter") ? " and is_public=true" : "") + " order by event_id";
        named.query(sql,Map.of("ids",ids),rs -> {
            Map<String,Object> event=new LinkedHashMap<>();
            event.put("action",rs.getString("action")); event.put("at",rs.getTimestamp("happened_at").toInstant().toString());
            if (!actor.role().equals("Reporter")) event.put("public",rs.getBoolean("is_public"));
            if (actor.role().equals("Dispatcher")) event.put("by",rs.getString("actor_id"));
            result.computeIfAbsent(rs.getString("request_id"),k -> new ArrayList<>()).add(event);
        });
        return result;
    }
    void event(String id,String action,String actorId,boolean isPublic) {
        jdbc.update("insert into request_events(request_id,action,actor_id,is_public) values (?,?,?,?)",id,action,actorId,isPublic);
    }

    @Transactional
    public Map<String,Object> create(Actor actor,CreateCommand d) {
        if (!actor.role().equals("Reporter")) throw ApiException.forbidden();
        if (Boolean.FALSE.equals(jdbc.queryForObject("select exists(select 1 from buildings where name=?)",Boolean.class,d.building()))) throw ApiException.validation("Choose a valid building.",Map.of("building","Choose a building from the list."));
        var inserted=jdbc.queryForList("""
            insert into repair_requests(title,description,building,room,reporter_id,public_summary,intake_key)
            values (?,?,?,?,?,'Awaiting review and assignment.',?)
            on conflict (reporter_id,intake_key) do nothing returning request_id
            """,String.class,d.title().trim(),d.description().trim(),d.building(),d.room().trim(),actor.id(),d.intakeKey());
        if (inserted.isEmpty()) {
            String existing=jdbc.queryForObject("select request_id from repair_requests where reporter_id=? and intake_key=?",String.class,actor.id(),d.intakeKey());
            var saved=get(existing,actor);
            if (!d.title().trim().equals(saved.get("title")) || !d.description().trim().equals(saved.get("description"))
                    || !d.building().equals(saved.get("building")) || !d.room().trim().equals(saved.get("room"))) {
                throw new ApiException(HttpStatus.CONFLICT,"ALREADY_FILED","Your previous submission was saved as "+existing+". Review it before sending another request.",Map.of(),saved);
            }
            return saved;
        }
        String id=inserted.getFirst();
        event(id,"Request created",actor.id(),true);
        return get(id,actor);
    }

    @Transactional
    public Map<String,Object> action(String id,Actor actor,ActionCommand command) {
        RepairRequest current=load(id,actor,true);
        if (current.revision() != command.revision()) throw new ApiException(HttpStatus.CONFLICT,"CONFLICT","This request changed after you started. Review the latest version before retrying. Your typed values are kept.",Map.of(),view(current,actor));
        var change=WorkflowRules.transition(current,actor,command.type(),command.draft(),actors.technicians());
        RepairRequest n=change.request();
        jdbc.update("update repair_requests set status=?,room=?,priority=?,assignee_id=?,repair_note=?,public_summary=?,repair_complete=?,verification_note=?,revision=?,updated_at=now() where request_id=? and revision=?",n.status(),n.room(),n.priority(),n.assigneeId(),n.repairNote(),n.publicSummary(),n.repairComplete(),n.verificationNote(),n.revision(),id,current.revision());
        if (change.publicEvent() != null) event(id,change.publicEvent(),actor.id(),true);
        event(id,change.action(),actor.id(),change.isPublic());
        return view(n,actor);
    }

    @Transactional
    public Map<String,Object> conflict(String id,Actor actor) {
        if (!actor.role().equals("Dispatcher")) throw ApiException.forbidden();
        RepairRequest r=load(id,actor,true);
        jdbc.update("update repair_requests set revision=revision+1,updated_at=now() where request_id=?",id);
        event(id,"Simulated concurrent review — revision increased","DISP-02",false);
        return get(r.id(),actor);
    }

    @Transactional
    public void reset(Actor actor) {
        if (!actor.role().equals("Dispatcher")) throw ApiException.forbidden();
        seed();
    }
    @Transactional
    public void initialize() {
        if (jdbc.queryForObject("select count(*) from repair_requests",Integer.class) == 0) seed();
    }
    private void seed() {
        // Serialize reset with writes; identity sequence is deliberately never rewound.
        jdbc.execute("lock table repair_requests in exclusive mode");
        jdbc.update("delete from closure_batches");
        jdbc.update("delete from repair_observations");
        jdbc.update("delete from repair_requests");
        for (Map<String,Object> row : examples) {
            String id=(String)row.get("id");
            String assignee=(String)row.get("assigneeId");
            jdbc.update("insert into repair_requests(request_number,title,description,building,room,priority,status,reporter_id,assignee_id,repair_note,public_summary,repair_complete,revision) values (?,?,?,?,?,?,?,?,?,?,?,?,?)",Long.parseLong(id.substring(4)),row.get("title"),row.get("description"),row.get("building"),row.get("room"),row.get("priority"),row.get("status"),row.get("reporterId"),assignee.isBlank() ? null : assignee,row.get("repairNote"),row.get("publicSummary"),row.get("repairComplete"),row.get("revision"));
            jdbc.update("insert into request_events(request_id,action,actor_id,is_public,happened_at) values (?,'Request created',?,true,?::timestamptz)",id,row.get("reporterId"),"2026-10-07T15:00:00Z");
        }
    }
}
