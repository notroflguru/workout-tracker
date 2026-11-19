package notroflguru.workouttracker.user.dto.request;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

@Schema(description = "Объект запроса изменения пользователя")
public class PatchUserRequest {
    @Size(max = 100)
    @Schema(description = "Имя пользователя", example = "changed_pavel")
    private String name;

    @Email
    @Schema(description = "Почта пользователя", example = "changed_user@example.com")
    private String email;


    public String getName() {
        return name;
    }

    public void setName(String name) {
        this.name = name;
    }

    public String getEmail() {
        return email;
    }

    public void setEmail(String email) {
        this.email = email;
    }

}
