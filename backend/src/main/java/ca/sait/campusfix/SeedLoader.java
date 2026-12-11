package ca.sait.campusfix;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.stereotype.Component;
@Component
public class SeedLoader implements ApplicationRunner {
    private final RequestService service;
    SeedLoader(RequestService service) { this.service=service; }
    @Override public void run(ApplicationArguments args) { service.initialize(); }
}
