package notroflguru.workouttracker.workout;

import notroflguru.workouttracker.PostgresIntegrationTest;
import org.flywaydb.core.Flyway;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.JdbcTemplate;

import javax.sql.DataSource;
import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;

class WorkoutMigrationTest extends PostgresIntegrationTest {

    @Test
    void migrationPreservesRowsAndResolvesTiesById(@Autowired DataSource dataSource) {
        var config = Flyway.configure().dataSource(dataSource).schemas("workout_upgrade");
        config.target("1.2").load().migrate();

        JdbcTemplate jdbc = new JdbcTemplate(dataSource);
        jdbc.update("""
                INSERT INTO workout_upgrade.users (id, login, email, password_hash, role)
                VALUES (1, 'tester', 'test@example.com', 'test', 'USER')
                """);
        jdbc.update("INSERT INTO workout_upgrade.workout (id, date, user_id) VALUES (1, current_date, 1)");
        jdbc.update("""
                INSERT INTO workout_upgrade.workout_exercise (id, workout_id, exercise_id, order_number)
                VALUES (1, 1, 1, 9), (2, 1, 2, 3), (3, 1, 3, 3)
                """);
        jdbc.update("""
                INSERT INTO workout_upgrade.exercise_set (id, workout_exercise_id, reps, order_number)
                VALUES (1, 1, 5, 2), (2, 1, 8, 2), (3, 2, 7, 8)
                """);

        config.target("1.4").load().migrate();

        assertEquals(List.of(3, 1, 2), jdbc.queryForList(
                "SELECT order_number FROM workout_upgrade.workout_exercise ORDER BY id", Integer.class));
        assertEquals(List.of(1, 2, 1), jdbc.queryForList(
                "SELECT order_number FROM workout_upgrade.exercise_set ORDER BY id", Integer.class));
    }
}
