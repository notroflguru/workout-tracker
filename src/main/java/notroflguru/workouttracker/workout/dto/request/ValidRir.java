package notroflguru.workouttracker.workout.dto.request;

import jakarta.validation.Constraint;
import jakarta.validation.ConstraintValidator;
import jakarta.validation.ConstraintValidatorContext;
import jakarta.validation.Payload;

import java.lang.annotation.Retention;
import java.lang.annotation.Target;
import java.util.regex.Pattern;

import static java.lang.annotation.ElementType.FIELD;
import static java.lang.annotation.RetentionPolicy.RUNTIME;

@Target(FIELD)
@Retention(RUNTIME)
@Constraint(validatedBy = ValidRir.Validator.class)
public @interface ValidRir {
    String message() default "Укажите RIR от 0 до 99 или диапазон с нижней границей не больше верхней";
    Class<?>[] groups() default {};
    Class<? extends Payload>[] payload() default {};

    class Validator implements ConstraintValidator<ValidRir, String> {
        private static final Pattern FORMAT = Pattern.compile("([0-9]{1,2})(?:-([0-9]{1,2}))?");

        @Override
        public boolean isValid(String value, ConstraintValidatorContext context) {
            if (value == null) {
                return true;
            }
            var match = FORMAT.matcher(value);
            return match.matches() && (match.group(2) == null
                    || Integer.parseInt(match.group(1)) <= Integer.parseInt(match.group(2)));
        }
    }
}
