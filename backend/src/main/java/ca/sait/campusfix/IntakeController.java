package ca.sait.campusfix;

import jakarta.validation.Valid;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/intake")
public class IntakeController {
    private final ActorService actors;
    private final IntakeService intake;
    IntakeController(ActorService actors,IntakeService intake) { this.actors=actors; this.intake=intake; }

    @GetMapping("/candidates")
    List<IntakeService.Candidate> candidates(@RequestHeader("X-Demo-Actor") String actor,@RequestParam String building,@RequestParam String room) {
        return intake.candidates(actors.resolve(actor),building,room);
    }
    @GetMapping("/observations")
    List<IntakeService.Observation> notes(@RequestHeader("X-Demo-Actor") String actor) { return intake.notes(actors.resolve(actor)); }
    @PostMapping("/observations")
    IntakeService.Observation add(@RequestHeader("X-Demo-Actor") String actor,@Valid @RequestBody IntakeService.AddNote note) {
        return intake.add(actors.resolve(actor),note);
    }
    @DeleteMapping("/observations/{id}")
    Map<String,Boolean> undo(@RequestHeader("X-Demo-Actor") String actor,@PathVariable UUID id) {
        intake.undo(actors.resolve(actor),id); return Map.of("undone",true);
    }
}
