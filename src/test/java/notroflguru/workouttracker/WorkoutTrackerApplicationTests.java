package notroflguru.workouttracker;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.jdbc.core.JdbcTemplate;

import java.sql.SQLException;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertInstanceOf;
import static org.junit.jupiter.api.Assertions.assertThrows;

class WorkoutTrackerApplicationTests extends PostgresIntegrationTest {

    @Autowired
    private JdbcTemplate jdbc;

    @Test
    void startupLoadsSeedExercisesAndInitialAdmin() {
        assertEquals(1, jdbc.queryForObject(
                "SELECT count(*) FROM exercise WHERE name = 'Bench press'", Integer.class));
        assertEquals(1, jdbc.queryForObject(
                "SELECT count(*) FROM users WHERE login = 'test_admin' AND role = 'ADMIN'", Integer.class));
    }

    @Test
    void databaseRejectsBlankExerciseDescription() {
        DataIntegrityViolationException error = assertThrows(DataIntegrityViolationException.class,
                () -> jdbc.update("INSERT INTO exercise (name, description) VALUES (?, ?)",
                        "Invalid exercise", "     "));
        SQLException cause = assertInstanceOf(SQLException.class, error.getMostSpecificCause());
        assertEquals("23514", cause.getSQLState()); // PostgreSQL check_violation
    }
}
