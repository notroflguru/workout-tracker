package notroflguru.workouttracker.workout.exception;

public class InvalidWorkoutDateRangeException extends RuntimeException {
    public InvalidWorkoutDateRangeException() {
        super("Дата начала (from) не может быть позже даты окончания (to).");
    }
}
