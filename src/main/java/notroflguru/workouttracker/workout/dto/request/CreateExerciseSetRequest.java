package notroflguru.workouttracker.workout.dto.request;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.*;

import java.math.BigDecimal;

public class CreateExerciseSetRequest {

    @Positive
    @Digits(integer = 17, fraction = 2)
    @Schema(description = "Вес в кг, до двух знаков после запятой. Для подходов без веса оставьте пустым", example = "70.0")
    private BigDecimal weight;

    @Positive
    @Schema(description = "Количество повторений", example = "5")
    private int reps;

    @ValidRir
    @Schema(description = "Повторения в запасе от 0 до 99 или диапазон от меньшего к большему", example = "2-3")
    private String rir;

    @Positive
    @Schema(deprecated = true, description = "Порядок определяется позицией в массиве. Поле можно опустить.")
    private Integer orderNumber;

    public BigDecimal getWeight() {
        return weight;
    }

    public void setWeight(BigDecimal weight) {
        this.weight = weight;
    }

    public int getReps() {
        return reps;
    }

    public void setReps(int reps) {
        this.reps = reps;
    }

    public String getRir() {
        return rir;
    }

    public void setRir(String rir) {
        this.rir = rir;
    }

    public Integer getOrderNumber() {
        return orderNumber;
    }

    public void setOrderNumber(Integer orderNumber) {
        this.orderNumber = orderNumber;
    }
}
