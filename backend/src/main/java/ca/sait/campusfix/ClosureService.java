package ca.sait.campusfix;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.util.*;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class ClosureService {
    private final JdbcTemplate db;
    private final RequestService requests;

    ClosureService(JdbcTemplate db, RequestService requests) {
        this.db = db;
        this.requests = requests;
    }

    private void dispatcher(Actor actor) {
        if (!actor.role().equals("Dispatcher")) throw ApiException.forbidden();
    }

    private ApiException conflict(String message) {
        return new ApiException(HttpStatus.CONFLICT, "CONFLICT", message, Map.of(), null);
    }

    public record Receipt(UUID id, List<String> ids, long remainingMs, boolean undone, int queued, int sent) {}

    private Receipt receipt(ResultSet rs, int row) throws SQLException {
        return new Receipt(rs.getObject("id", UUID.class), Arrays.asList((String[])rs.getArray("ids").getArray()),
            rs.getLong("remaining_ms"), rs.getBoolean("undone"), rs.getInt("queued"), rs.getInt("sent"));
    }

    private static final String SUMMARY = """
        select b.id, b.undone, b.undo_until, array_agg(i.request_id order by i.request_id) ids,
               greatest(0, extract(epoch from (b.undo_until-clock_timestamp()))*1000)::bigint remaining_ms,
               count(*) filter (where i.mail_state='queued') queued,
               count(*) filter (where i.mail_state='sent') sent
        from closure_batches b join closure_items i on i.batch_id=b.id
        """;

    public List<Receipt> recent(Actor actor) {
        dispatcher(actor);
        return db.query(SUMMARY + """
             where b.dispatcher=? and ((not b.undone and b.undo_until > clock_timestamp())
                 or b.id=(select id from closure_batches where dispatcher=? order by undo_until desc limit 1))
             group by b.id order by b.undo_until desc
            """, this::receipt, actor.id(), actor.id());
    }

    private Receipt get(UUID id, Actor actor) {
        List<Receipt> result = db.query(SUMMARY+" where b.id=? and b.dispatcher=? group by b.id",
            this::receipt, id, actor.id());
        if (result.isEmpty()) throw ApiException.missing();
        return result.getFirst();
    }

    @Transactional
    public Receipt close(Actor actor, BatchCommand command) {
        dispatcher(actor);
        var sorted = command.items().stream().sorted(Comparator.comparing(BatchCommand.Item::id)).toList();
        var ids = sorted.stream().map(BatchCommand.Item::id).distinct().toList();
        if (ids.size() != sorted.size()) throw ApiException.validation("A request appears twice.", Map.of());
        UUID id = command.id();
        if (db.update("insert into closure_batches(id,dispatcher) values (?,?) on conflict do nothing", id, actor.id()) == 0) {
            Receipt previous = get(id, actor);
            if (!previous.ids().equals(ids)) throw conflict("This batch reference belongs to a different selection.");
            return previous;
        }
        for (var item : sorted) {
            RepairRequest row = requests.load(item.id(), actor, true);
            if (row.revision() != item.revision())
                throw new ApiException(HttpStatus.CONFLICT, "CONFLICT", row.id()+" changed. Review the latest evidence before closing.",
                    Map.of(), requests.get(row.id(),actor));
            if (!row.status().equals("Ready for review"))
                throw conflict(row.id()+" is no longer ready for review. Check your selection.");
            try {
                requests.action(row.id(), actor, new ActionCommand("close", item.revision(), command.draft()));
            } catch (ApiException ex) {
                throw new ApiException(ex.status, ex.code, row.id()+": "+ex.getMessage(), ex.fields, ex.latest);
            }
            db.update("insert into closure_items(batch_id,request_id,closed_revision,previous_note) values (?,?,?,?)",
                id, row.id(), row.revision()+1, row.verificationNote());
        }
        db.update("update closure_batches set undo_until=clock_timestamp()+interval '10 seconds' where id=?", id);
        return get(id, actor);
    }

    @Transactional
    public Receipt undo(UUID id, Actor actor) {
        dispatcher(actor);
        var owners = db.queryForList("select dispatcher from closure_batches where id=? for update", String.class, id);
        if (owners.isEmpty() || !owners.getFirst().equals(actor.id())) throw ApiException.missing();
        Receipt current = get(id, actor);
        if (current.undone()) return current;
        if (current.remainingMs() <= 0) throw conflict("The 10-second undo window has ended.");
        var items = db.queryForList("select * from closure_items where batch_id=? order by request_id", id);
        for (var item : items) {
            String requestId = (String)item.get("request_id");
            if (db.update("""
                update repair_requests set status='Ready for review', verification_note=?, revision=revision+1, updated_at=now()
                where request_id=? and status='Closed' and revision=?
                """, item.get("previous_note"),requestId,item.get("closed_revision")) != 1)
                throw conflict(requestId+" changed after closing. Review its history.");
            requests.event(requestId, "Closure undone; returned to review", actor.id(), true);
        }
        db.update("update closure_items set mail_state='cancelled' where batch_id=?", id);
        db.update("update closure_batches set undone=true where id=?", id);
        return get(id, actor);
    }
}
