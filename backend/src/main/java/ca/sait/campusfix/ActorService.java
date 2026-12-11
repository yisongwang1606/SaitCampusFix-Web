package ca.sait.campusfix;

import java.util.List;
import java.util.Set;
import java.util.stream.Collectors;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;

@Service
public class ActorService {
    private final JdbcTemplate jdbc;
    ActorService(JdbcTemplate jdbc) { this.jdbc=jdbc; }
    public Actor resolve(String id) {
        if (id == null || id.isBlank() || id.length() > 32) throw ApiException.forbidden();
        List<Actor> actors=jdbc.query("select * from demo_actors where actor_id=?", (rs,n) -> new Actor(rs.getString("actor_id"),rs.getString("role"),rs.getString("display_name"),rs.getString("initials")),id);
        if (actors.isEmpty()) throw ApiException.forbidden();
        return actors.getFirst();
    }
    Set<String> technicians() {
        return jdbc.queryForList("select actor_id from demo_actors where role='Technician'",String.class).stream().collect(Collectors.toSet());
    }
}
