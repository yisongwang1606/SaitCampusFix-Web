package ca.sait.campusfix;

import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.mail.MailException;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

@Component
public class ClosureMail {
    private static final Logger log = LoggerFactory.getLogger(ClosureMail.class);
    private final JdbcTemplate db;
    private final JavaMailSender sender;
    private final String from;

    ClosureMail(JdbcTemplate db, JavaMailSender sender, @Value("${app.mail-from}") String from) {
        this.db = db;
        this.sender = sender;
        this.from = from;
    }

    // The undo handler takes the same batch lock. Only committed, expired closures can be delivered.
    @Scheduled(fixedDelayString="${app.mail-poll-ms:500}")
    @Transactional
    public void deliverNext() {
        var rows = db.queryForList("""
            select b.id, i.request_id, i.closed_revision, i.attempts, r.revision, r.status, r.public_summary, a.email
            from closure_batches b join closure_items i on i.batch_id=b.id
            join repair_requests r on r.request_id=i.request_id join demo_actors a on a.actor_id=r.reporter_id
            where not b.undone and b.undo_until <= clock_timestamp() and i.mail_state='queued'
              and i.retry_after <= clock_timestamp()
            order by i.retry_after, b.undo_until, i.request_id limit 1 for update of b,i,r skip locked
            """);
        if (rows.isEmpty()) return;
        var row = rows.getFirst();
        UUID id = (UUID)row.get("id");
        String requestId = (String)row.get("request_id");
        if (!"Closed".equals(row.get("status")) || !row.get("revision").equals(row.get("closed_revision"))) {
            db.update("update closure_items set mail_state='cancelled' where batch_id=? and request_id=?", id, requestId);
            return;
        }
        String address = (String)row.get("email");
        if (address != null && !address.isBlank()) {
            var mail = new SimpleMailMessage();
            mail.setFrom(from);
            mail.setTo(address);
            mail.setSubject("SaitCampusFix · " + requestId + " closed");
            mail.setText("Your campus repair request " + requestId + " has been verified and closed.\n\n"
                + row.get("public_summary") + "\n\nSaitCampusFix repair desk");
            try {
                sender.send(mail);
                db.update("update closure_items set mail_state='sent' where batch_id=? and request_id=?", id, requestId);
                return;
            } catch (MailException e) {
                log.warn("Closure email for {} was deferred ({})", requestId, e.getClass().getSimpleName());
            }
        }
        int delay = Math.min(3600, 10 << Math.min(9, (int)row.get("attempts")));
        db.update("update closure_items set attempts=attempts+1,retry_after=clock_timestamp()+make_interval(secs=>?) where batch_id=? and request_id=?",
            delay, id, requestId);
    }
}
