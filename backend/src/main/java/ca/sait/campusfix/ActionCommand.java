package ca.sait.campusfix;
import java.util.Map;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
public record ActionCommand(@NotBlank String type, @NotNull @Positive Integer revision, @NotNull Map<String,Object> draft) {}
