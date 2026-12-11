package ca.sait.campusfix;

import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.util.List;
import java.util.Map;
import java.util.UUID;

public record BatchCommand(@NotNull UUID id, @NotEmpty List<@NotNull @Valid Item> items,
                           @NotNull Map<String,Object> draft) {
    public record Item(@NotBlank String id, @NotNull @Positive Integer revision) {}
}
