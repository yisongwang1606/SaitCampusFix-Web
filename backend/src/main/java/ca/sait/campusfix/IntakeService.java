package ca.sait.campusfix;

import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import jakarta.validation.constraints.*;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class IntakeService {
    public record Candidate(String id, String kind, String title, String building, String room, String summary) {}
    public record AddNote(@NotNull UUID id, @NotBlank @Size(max=60) String target,
                          @NotBlank @Size(max=100) String room, @NotBlank @Size(max=2000) String note) {}
    public record Observation(UUID id, String target, String room, String note, Instant expiresAt) {}
    private final JdbcTemplate db;
    IntakeService(JdbcTemplate db) { this.db=db; }

    private void reporter(Actor actor) {
        if (!"Reporter".equals(actor.role())) throw ApiException.forbidden();
    }
    public List<Candidate> candidates(Actor actor, String building, String room) {
        reporter(actor);
        return db.query("""
            select request_id as id, 'ticket' as kind, title, building, room, public_summary as summary
            from repair_requests where reporter_id=? and status<>'Closed' and building=? and lower(trim(room))=lower(trim(?))
            union all
            select notice_id, 'notice', title, building, room, public_update from facility_notices
            where active and building=? and lower(trim(room))=lower(trim(?))
            order by kind desc, id
            """,(r,i)->new Candidate(r.getString("id"),r.getString("kind"),r.getString("title"),r.getString("building"),
                r.getString("room"),r.getString("summary")),actor.id(),building,room,building,room);
    }
    private static final String NOTE_SELECT="""
        select id,coalesce(request_id,notice_id) as target,room,note,expires_at from repair_observations
        where expires_at>now()
        """;
    private static final org.springframework.jdbc.core.RowMapper<Observation> NOTE=(r,i)->
        new Observation(r.getObject("id",UUID.class),r.getString("target"),r.getString("room"),
            r.getString("note"),r.getTimestamp("expires_at").toInstant());

    public List<Observation> notes(Actor actor) {
        if ("Dispatcher".equals(actor.role())) return db.query(NOTE_SELECT+" and note is not null order by created_at desc",NOTE);
        reporter(actor);
        return db.query(NOTE_SELECT+" and reporter_id=? and note is not null order by created_at desc",NOTE,actor.id());
    }

    @Transactional
    public Observation add(Actor actor, AddNote c) {
        reporter(actor);
        boolean notice=c.target().startsWith("FAC-");
        List<String> rooms=notice
            ? db.queryForList("select room from facility_notices where notice_id=? and active",String.class,c.target())
            : db.queryForList("select room from repair_requests where request_id=? and reporter_id=? and status<>'Closed' for share",
                              String.class,c.target(),actor.id());
        if (rooms.isEmpty()) throw ApiException.missing();
        if (!rooms.getFirst().trim().equalsIgnoreCase(c.room().trim())) throw ApiException.validation("The room changed. Check for matches again.",Map.of());
        db.update("""
            insert into repair_observations(id,reporter_id,request_id,notice_id,room,note)
            values (?,?,?,?,?,?) on conflict(id) do nothing
            """,c.id(),actor.id(),notice?null:c.target(),notice?c.target():null,rooms.getFirst(),c.note().trim());
        var saved=db.query(NOTE_SELECT+" and id=? and reporter_id=?",NOTE,c.id(),actor.id());
        if (saved.isEmpty() || !saved.getFirst().target().equals(c.target()) || !c.note().trim().equals(saved.getFirst().note()))
            throw new ApiException(HttpStatus.CONFLICT,"CONFLICT","This confirmation was already used. Review the note again.",Map.of(),null);
        return saved.getFirst();
    }
    public void undo(Actor actor,UUID id) {
        reporter(actor);
        // Keep an empty receipt so a delayed retry cannot restore an undone note.
        if (db.update("update repair_observations set note=null where id=? and reporter_id=? and expires_at>now()",id,actor.id())==0)
            throw ApiException.missing();
    }
    @Scheduled(fixedDelay=60000)
    public void purgeExpired() { db.update("delete from repair_observations where expires_at<=now()"); }
}
