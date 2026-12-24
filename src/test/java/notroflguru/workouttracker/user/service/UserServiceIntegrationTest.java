package notroflguru.workouttracker.user.service;

import notroflguru.workouttracker.PostgresIntegrationTest;
import notroflguru.workouttracker.user.dto.request.RegisterRequest;
import notroflguru.workouttracker.user.exception.UserAlreadyExistsException;
import notroflguru.workouttracker.user.model.Role;
import notroflguru.workouttracker.user.model.User;
import notroflguru.workouttracker.user.repository.UserRepository;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.test.context.jdbc.Sql;

import static org.junit.jupiter.api.Assertions.*;

@Sql(statements = "DELETE FROM users WHERE login IN ('pavel', 'another')", executionPhase = Sql.ExecutionPhase.AFTER_TEST_METHOD)
class UserServiceIntegrationTest extends PostgresIntegrationTest {

    @Autowired
    private UserService userService;

    @Autowired
    private UserRepository userRepository;

    @Test
    @DisplayName("Should successfully create user")
    void createUser_SuccessfullySaved() {
        RegisterRequest request = registerRequest();

        User result = userService.createUser(request);

        assertNotNull(result.getId());
        assertEquals("pavel", result.getLogin());
        assertEquals("Pavel", result.getName());
        assertEquals("pavel@example.com", result.getEmail());
        assertNotEquals(request.getPassword(), result.getPasswordHash());

        assertTrue(userRepository.existsById(result.getId()));
    }

    @Test
    @DisplayName("Should save encoded password")
    void createUser_EncodesPassword() {
        RegisterRequest request = registerRequest();

        User result = userService.createUser(request);

        User savedUser = userRepository.findById(result.getId())
                .orElseThrow();

        assertNotEquals(request.getPassword(), savedUser.getPasswordHash());
        assertNotNull(savedUser.getPasswordHash());
    }

    @Test
    @DisplayName("Should assign USER role")
    void createUser_SetsUserRole() {
        User result = userService.createUser(registerRequest());

        assertEquals(Role.USER, result.getRole());
    }

    @Test
    @DisplayName("Should throw exception when login already exists")
    void createUser_WhenLoginExists_ThrowsException() {
        userService.createUser(registerRequest());

        RegisterRequest duplicate = registerRequest();
        duplicate.setEmail("another@example.com");

        assertThrows(
                UserAlreadyExistsException.class,
                () -> userService.createUser(duplicate)
        );

        assertEquals(1, userRepository.countByRole(Role.USER));
    }

    @Test
    @DisplayName("Should throw exception when email already exists")
    void createUser_WhenEmailExists_ThrowsException() {
        userService.createUser(registerRequest());

        RegisterRequest duplicate = registerRequest();
        duplicate.setLogin("another");

        assertThrows(
                UserAlreadyExistsException.class,
                () -> userService.createUser(duplicate)
        );

        assertEquals(1, userRepository.countByRole(Role.USER));
    }

    private RegisterRequest registerRequest() {
        RegisterRequest request = new RegisterRequest();
        request.setLogin("pavel");
        request.setName("Pavel");
        request.setEmail("pavel@example.com");
        request.setPassword("StrongPassword123!");
        return request;
    }
}