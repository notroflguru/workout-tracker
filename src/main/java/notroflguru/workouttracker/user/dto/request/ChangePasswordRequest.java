package notroflguru.workouttracker.user.dto.request;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public class ChangePasswordRequest {
    @NotBlank
    @Schema(description = "Старый пароль пользователя", example = "Old_password_123")
    private String oldPassword;

    @Size(min = 8, max = 100)
    @Pattern(
            regexp = "^(?=.*[a-z])(?=.*[A-Z])(?=.*\\d)(?=.*[@$!%*?&_])[A-Za-z\\d@$!%*?&_]{8,100}$",
            message = "Пароль должен состоять минимум из 8 символов, включать заглавные и строчные буквы, цифры и специальные знаки."
    )
    @NotBlank
    @Schema(description = "Новый пароль пользователя", example = "Very_Strong_Password_123")
    private String newPassword;

    public String getOldPassword() {
        return oldPassword;
    }

    public String getNewPassword() {
        return newPassword;
    }
}
