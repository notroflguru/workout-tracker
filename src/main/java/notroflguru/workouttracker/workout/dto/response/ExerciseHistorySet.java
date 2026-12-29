package notroflguru.workouttracker.workout.dto.response;

import java.math.BigDecimal;
import java.time.LocalDate;

public record ExerciseHistorySet(
        Long workoutId, LocalDate date, int exerciseOrder, int setOrder,
        BigDecimal weight, int reps, String rir
) {}
