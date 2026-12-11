package ca.sait.campusfix;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
public record CreateCommand(
    @NotBlank(message="Enter the equipment or repair issue.") @Size(max=160) String title,
    @NotBlank(message="Choose a building.") @Size(max=100) String building,
    @NotBlank(message="Enter a room or specific location.") @Size(max=100) String room,
    @NotBlank(message="Describe the issue.") @Size(max=2000) String description,
    java.util.UUID intakeKey) {}
