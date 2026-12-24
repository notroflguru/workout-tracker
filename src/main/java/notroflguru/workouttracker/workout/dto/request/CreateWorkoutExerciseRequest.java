package notroflguru.workouttracker.workout.dto.request;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;

import java.util.List;

public class CreateWorkoutExerciseRequest {
    @NotNull @Positive
    @Schema(description = "Уникальный идентификатор", example = "1")
    private Long exerciseId;

    @Positive
    @Schema(deprecated = true, description = "Порядок определяется позицией в массиве. Поле можно опустить.")
    private Integer orderNumber;

    @NotEmpty
    @Schema(description = "Подходы в порядке выполнения")
    private List<@NotNull @Valid CreateExerciseSetRequest> exerciseSetRequestList;

    public Long getExerciseId() {
        return exerciseId;
    }

    public void setExerciseId(Long exerciseId) {
        this.exerciseId = exerciseId;
    }

    public Integer getOrderNumber() {
        return orderNumber;
    }

    public void setOrderNumber(Integer orderNumber) {
        this.orderNumber = orderNumber;
    }

    public List<CreateExerciseSetRequest> getExerciseSetRequestList() {
        return exerciseSetRequestList;
    }

    public void setExerciseSetRequestList(List<CreateExerciseSetRequest> exerciseSetRequestList) {
        this.exerciseSetRequestList = exerciseSetRequestList;
    }
}
