package ca.sait.campusfix;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;

@org.springframework.scheduling.annotation.EnableScheduling
@SpringBootApplication
public class CampusFixApplication {

	public static void main(String[] args) {
		SpringApplication.run(CampusFixApplication.class, args);
	}

}
