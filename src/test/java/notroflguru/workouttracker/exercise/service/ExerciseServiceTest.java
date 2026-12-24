package notroflguru.workouttracker.exercise.service;

import jakarta.persistence.EntityManager;
import notroflguru.workouttracker.PostgresIntegrationTest;
import notroflguru.workouttracker.exercise.dto.request.CreateExerciseRequest;
import notroflguru.workouttracker.exercise.dto.response.ExerciseResponse;
import notroflguru.workouttracker.exercise.model.Exercise;
import notroflguru.workouttracker.exercise.model.Muscle;
import notroflguru.workouttracker.exercise.exception.ExerciseAlreadyExistsException;
import notroflguru.workouttracker.exercise.exception.ExerciseNotFoundException;
import notroflguru.workouttracker.exercise.repository.ExerciseRepository;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.test.context.jdbc.Sql;

import java.util.List;

import static org.junit.jupiter.api.Assertions.*;

@Sql(statements = "DELETE FROM exercise WHERE name = 'Test bench press'", executionPhase = Sql.ExecutionPhase.AFTER_TEST_METHOD)
class ExerciseServiceTest extends PostgresIntegrationTest {

    @Autowired
    private ExerciseService exerciseService;

    @Autowired
    private ExerciseRepository exerciseRepository;

    @Autowired
    private EntityManager entityManager;

    // Успешное создание упражнения
    @Test
    @DisplayName("Should successfully create an exercise")
    void createExercise_ReturnsCreatedExercise() {
        CreateExerciseRequest request = createExerciseRequest("Test bench press");

        ExerciseResponse response = exerciseService.createExercise(request);

        assertEquals("Test bench press", response.getName());
        assertEquals("Bench press with a barbell", response.getDescription());
        assertEquals(List.of(Muscle.CHEST, Muscle.TRICEPS), response.getMuscleList());
    }

    // Успешный поиск упражнения по имени игнорируя регистр
    @Test
    @DisplayName("Should find an exercise by name ignoring case")
    void findExerciseByName_IgnoresCase() {
        exerciseService.createExercise(createExerciseRequest("Test bench press"));

        ExerciseResponse response = exerciseService.findByName("Test bEnCh PrEsS");

        assertEquals("Test bench press", response.getName());
    }

    @Test
    @DisplayName("Should persist created exercise in database")
    void createExercise_PersistsExercise() {
        CreateExerciseRequest request =
                createExerciseRequest("Test bench press");

        entityManager.clear();

        ExerciseResponse response =
                exerciseService.createExercise(request);

        assertTrue(exerciseRepository.existsById(response.getId()));

        Exercise savedExercise = exerciseRepository
                .findById(response.getId())
                .orElseThrow();

        assertEquals("Test bench press", savedExercise.getName());
        assertEquals("Bench press with a barbell",
                savedExercise.getDescription());
        assertEquals(
                List.of(Muscle.CHEST, Muscle.TRICEPS),
                savedExercise.getMuscleList()
        );
    }


    // Успешный поиск упражнения по идентификатору
    @Test
    @DisplayName("Should find an exercise by ID")
    void findExerciseById_ReturnsExercise() {
        ExerciseResponse createdExercise = exerciseService.createExercise(createExerciseRequest("Test bench press"));

        ExerciseResponse response = exerciseService.findById(createdExercise.getId());

        assertEquals(createdExercise.getId(), response.getId());
        assertEquals("Test bench press", response.getName());
    }

    // Выброс исключения при поиске несуществующего упражнения
    @Test
    @DisplayName("Should throw an exception when an exercise does not exist")
    void findExerciseByName_WhenExerciseDoesNotExist_ThrowsException() {
        assertThrows(
                ExerciseNotFoundException.class,
                () -> exerciseService.findByName("Unknown exercise")
        );
    }

    // Выброс исключения при создании уже существующего упражнения (имя - уникальное)
    @Test
    @DisplayName("Should throw an exception when an exercise already exists")
    void createExercise_WhenExerciseAlreadyExists_ThrowsException() {
        exerciseService.createExercise(createExerciseRequest("Test bench press"));

        assertThrows(
                ExerciseAlreadyExistsException.class,
                () -> exerciseService.createExercise(createExerciseRequest("Test bEnCh PrEsS"))
        );
    }

    private CreateExerciseRequest createExerciseRequest(String name) {
        CreateExerciseRequest request = new CreateExerciseRequest();
        request.setName(name);
        request.setDescription("Bench press with a barbell");
        request.setMuscleList(List.of(Muscle.CHEST, Muscle.TRICEPS));
        return request;
    }
}
