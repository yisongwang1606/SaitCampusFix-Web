package ca.sait.campusfix;

import java.util.List;
import java.util.Map;
import jakarta.validation.Valid;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api")
public class RequestController {
    private final ClosureService closures;
    private final ActorService actors;
    private final RequestService requests;
    private final JdbcTemplate jdbc;
    private final boolean demo;
    private final int delayMs;
    RequestController(ClosureService closures,ActorService actors,RequestService requests,JdbcTemplate jdbc,@Value("${app.demo-controls}") boolean demo,@Value("${app.demo-delay-ms}") int delayMs) {
        this.closures=closures; this.actors=actors; this.requests=requests; this.jdbc=jdbc; this.demo=demo; this.delayMs=Math.max(0,Math.min(delayMs,2000));
    }
    @GetMapping("/health")
    Map<String,Object> health() {
        jdbc.queryForObject("select 1",Integer.class);
        return Map.of("status","UP","database","PostgreSQL","java",System.getProperty("java.version"));
    }
    @GetMapping("/requests")
    List<Map<String,Object>> list(@RequestHeader(value="X-Demo-Actor",required=false) String id) { return requests.list(actors.resolve(id)); }
    @GetMapping("/requests/{requestId}")
    Map<String,Object> get(@PathVariable String requestId,@RequestHeader(value="X-Demo-Actor",required=false) String id) { return requests.get(requestId,actors.resolve(id)); }
    @PostMapping("/requests") @ResponseStatus(HttpStatus.CREATED)
    Map<String,Object> create(@RequestHeader(value="X-Demo-Actor",required=false) String id,@RequestHeader(value="X-Demo-Fail-Save",defaultValue="false") boolean fail,@Valid @RequestBody CreateCommand command) {
        Actor actor=actors.resolve(id); if (!actor.role().equals("Reporter")) throw ApiException.forbidden();
        beforeSave(fail); return requests.create(actor,command);
    }
    @PostMapping("/requests/{requestId}/actions")
    Map<String,Object> action(@PathVariable String requestId,@RequestHeader(value="X-Demo-Actor",required=false) String id,@RequestHeader(value="X-Demo-Fail-Save",defaultValue="false") boolean fail,@Valid @RequestBody ActionCommand command) {
        Actor actor=actors.resolve(id); requests.get(requestId,actor);
        beforeSave(fail);
        if ("close".equals(command.type())) {
            closures.close(actor,new BatchCommand(java.util.UUID.randomUUID(),List.of(new BatchCommand.Item(requestId,command.revision())),command.draft()));
            return requests.get(requestId,actor);
        }
        return requests.action(requestId,actor,command);
    }
    @GetMapping("/closures")
    List<ClosureService.Receipt> closures(@RequestHeader(value="X-Demo-Actor",required=false) String id) {
        return closures.recent(actors.resolve(id));
    }
    @PostMapping("/closures")
    ClosureService.Receipt close(@RequestHeader(value="X-Demo-Actor",required=false) String id,
            @RequestHeader(value="X-Demo-Fail-Save",defaultValue="false") boolean fail, @Valid @RequestBody BatchCommand command) {
        beforeSave(fail);
        return closures.close(actors.resolve(id),command);
    }
    @PostMapping("/closures/{batch}/undo")
    ClosureService.Receipt undo(@RequestHeader(value="X-Demo-Actor",required=false) String id,@PathVariable java.util.UUID batch) {
        return closures.undo(batch,actors.resolve(id));
    }
    @PostMapping("/demo/requests/{requestId}/revision")
    Map<String,Object> conflict(@PathVariable String requestId,@RequestHeader(value="X-Demo-Actor",required=false) String id) {
        requireDemo(); return requests.conflict(requestId,actors.resolve(id));
    }
    @PostMapping("/demo/reset")
    List<Map<String,Object>> reset(@RequestHeader(value="X-Demo-Actor",required=false) String id) {
        requireDemo(); Actor actor=actors.resolve(id); requests.reset(actor); return requests.list(actor);
    }
    private void requireDemo() { if (!demo) throw ApiException.forbidden(); }
    private void beforeSave(boolean fail) {
        if (demo && delayMs > 0) {
            try { Thread.sleep(delayMs); } catch (InterruptedException e) { Thread.currentThread().interrupt(); throw new ApiException(HttpStatus.SERVICE_UNAVAILABLE,"SAVE","The request was interrupted before saving. Your draft is kept.",Map.of(),null); }
        }
        if (fail) {
            requireDemo();
            throw new ApiException(HttpStatus.SERVICE_UNAVAILABLE,"SAVE","Simulated server save failure. Nothing was saved. Your typed values are kept; retry when ready.",Map.of(),null);
        }
    }
}
