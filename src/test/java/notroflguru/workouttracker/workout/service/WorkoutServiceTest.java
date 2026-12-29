package notroflguru.workouttracker.workout.service;

import jakarta.persistence.EntityManager;
import notroflguru.workouttracker.PostgresIntegrationTest;
import notroflguru.workouttracker.exercise.model.Muscle;
import notroflguru.workouttracker.exercise.exception.ExerciseNotFoundException;
import notroflguru.workouttracker.exercise.model.Exercise;
import notroflguru.workouttracker.exercise.repository.ExerciseRepository;
import notroflguru.workouttracker.user.model.Role;
import notroflguru.workouttracker.user.model.User;
import notroflguru.workouttracker.user.repository.UserRepository;
import notroflguru.workouttracker.workout.dto.request.CreateExerciseSetRequest;
import notroflguru.workouttracker.workout.dto.request.CreateWorkoutExerciseRequest;
import notroflguru.workouttracker.workout.dto.request.CreateWorkoutRequest;
import notroflguru.workouttracker.workout.dto.request.PatchWorkoutRequest;
import notroflguru.workouttracker.workout.dto.response.ExerciseSetResponse;
import notroflguru.workouttracker.workout.dto.response.ShortWorkoutResponse;
import notroflguru.workouttracker.workout.dto.response.WorkoutExerciseResponse;
import notroflguru.workouttracker.workout.dto.response.WorkoutResponse;
import notroflguru.workouttracker.workout.exception.InvalidWorkoutDateRangeException;
import notroflguru.workouttracker.workout.exception.WorkoutNotFoundException;
import notroflguru.workouttracker.workout.repository.ExerciseSetRepository;
import notroflguru.workouttracker.workout.repository.WorkoutExerciseRepository;
import notroflguru.workouttracker.workout.repository.WorkoutRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.jdbc.Sql;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.*;

@Sql(statements = {
        "DELETE FROM users WHERE login = 'login'",
        "DELETE FROM exercise WHERE name IN ('Test squat', 'Test deadlift')"
}, executionPhase = Sql.ExecutionPhase.AFTER_TEST_METHOD)
public class WorkoutServiceTest extends PostgresIntegrationTest {

    @Autowired
    private WorkoutService workoutService;

    @Autowired
    private WorkoutRepository workoutRepository;

    @Autowired
    private ExerciseRepository exerciseRepository;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private WorkoutExerciseRepository workoutExerciseRepository;

    @Autowired
    private ExerciseSetRepository exerciseSetRepository;

    @Autowired
    private EntityManager entityManager;

    @Autowired
    private JdbcTemplate jdbcTemplate;

    private Exercise exercise1;
    private Exercise exercise2;
    private User user;

    @BeforeEach
    void setUp() {
        exercise1 = new Exercise();
        exercise1.setName("Test squat");
        exercise1.setDescription("Squat with a barbell");
        exercise1.setMuscleList(List.of(Muscle.QUADRICEPS, Muscle.HAMSTRINGS, Muscle.GLUTES));
        exerciseRepository.save(exercise1);
        exercise2 = new Exercise();
        exercise2.setName("Test deadlift");
        exercise2.setDescription("Deadlift with a barbell");
        exercise2.setMuscleList(List.of(Muscle.HAMSTRINGS, Muscle.GLUTES));
        exerciseRepository.save(exercise2);
        user = new User();
        user.setPasswordHash("1233456356356");
        user.setEmail("example@example.com");
        user.setLogin("login");
        user.setRole(Role.USER);
        userRepository.save(user);
    }
    @Test
    void exerciseHistoryFiltersByOwnerAndExerciseAndOrdersSets() {
        var request = createWorkoutRequest();
        request.setDate(LocalDate.of(2026, 12, 12));
        var latest = workoutService.createWorkout(request, user.getId());
        request.setDate(LocalDate.of(2026, 12, 10));
        workoutService.createWorkout(request, user.getId());

        var history = workoutService.exerciseHistory(user.getId(), exercise1.getId());
        assertEquals(4, history.size());
        assertEquals(latest.getId(), history.get(0).workoutId());
        assertEquals(120.0, history.get(0).weight().doubleValue());
        assertEquals("1", history.get(1).rir());
        assertEquals(LocalDate.of(2026, 12, 10), history.get(2).date());
        assertTrue(workoutService.exerciseHistory(-1L, exercise1.getId()).isEmpty());
        assertThrows(ExerciseNotFoundException.class, () -> workoutService.exerciseHistory(user.getId(), -1L));
    }

    private CreateWorkoutRequest createWorkoutRequest() {

        CreateExerciseSetRequest exerciseSetRequest1 = createExerciseSetRequest(120.0, 5, "2-3");
        CreateExerciseSetRequest exerciseSetRequest2 = createExerciseSetRequest(125.0, 3, "1");
        CreateExerciseSetRequest exerciseSetRequest3 = createExerciseSetRequest(160.0, 5, "5-6");
        CreateExerciseSetRequest exerciseSetRequest4 = createExerciseSetRequest(180.0, 3, "2-3");


        List<CreateExerciseSetRequest> exerciseSetRequestList1 = new ArrayList<>();
        exerciseSetRequestList1.add(exerciseSetRequest1);
        exerciseSetRequestList1.add(exerciseSetRequest2);

        List<CreateExerciseSetRequest> exerciseSetRequestList2 = new ArrayList<>();
        exerciseSetRequestList2.add(exerciseSetRequest3);
        exerciseSetRequestList2.add(exerciseSetRequest4);

        CreateWorkoutExerciseRequest workoutExerciseRequest1 = createWorkoutExerciseRequest(exerciseSetRequestList1, exercise1.getId());
        CreateWorkoutExerciseRequest workoutExerciseRequest2 = createWorkoutExerciseRequest(exerciseSetRequestList2, exercise2.getId());


        List<CreateWorkoutExerciseRequest> workoutExerciseRequestList = new ArrayList<>();
        workoutExerciseRequestList.add(workoutExerciseRequest1);
        workoutExerciseRequestList.add(workoutExerciseRequest2);

        CreateWorkoutRequest request = new CreateWorkoutRequest();
        request.setDate(LocalDate.now());
        request.setNotes("Первая тренировка");
        request.setWorkoutExerciseRequestList(workoutExerciseRequestList);

        return request;
    }

    // Успешное создание тренировки с каскадной записью в соответствующие таблицы
    @Test
    @DisplayName("Should successfully create a workout")
    void createWorkout_ReturnsCreatedWorkout() {
        CreateWorkoutRequest request = createWorkoutRequest();

        WorkoutResponse response = workoutService.createWorkout(request, user.getId());

        assertEquals(LocalDate.now(), response.getDate());
        assertEquals("Первая тренировка", response.getNotes());
        assertEquals(1, workoutRepository.count());
        assertEquals(2, workoutExerciseRepository.count());
        assertEquals(4, exerciseSetRepository.count());

        WorkoutExerciseResponse workoutExerciseResponse1 = response.getWorkoutExerciseResponseList().get(0);
        assertEquals(exercise1.getId(), workoutExerciseResponse1.getExerciseId());
        assertEquals("Test squat", workoutExerciseResponse1.getExerciseName());
        assertEquals(1, workoutExerciseResponse1.getOrderNumber());

        ExerciseSetResponse exerciseSetResponse1 = workoutExerciseResponse1.getExerciseSetResponseList().get(0);
        assertEquals(1, exerciseSetResponse1.getOrderNumber());
        assertEquals("2-3", exerciseSetResponse1.getRir());
        assertEquals(5, exerciseSetResponse1.getReps());
        assertEquals(BigDecimal.valueOf(120.0), exerciseSetResponse1.getWeight());

        ExerciseSetResponse exerciseSetResponse2 = workoutExerciseResponse1.getExerciseSetResponseList().get(1);
        assertEquals(2, exerciseSetResponse2.getOrderNumber());
        assertEquals("1", exerciseSetResponse2.getRir());
        assertEquals(3, exerciseSetResponse2.getReps());
        assertEquals(BigDecimal.valueOf(125.0), exerciseSetResponse2.getWeight());

        WorkoutExerciseResponse workoutExerciseResponse2 = response.getWorkoutExerciseResponseList().get(1);
        assertEquals(exercise2.getId(), workoutExerciseResponse2.getExerciseId());
        assertEquals("Test deadlift", workoutExerciseResponse2.getExerciseName());
        assertEquals(2, workoutExerciseResponse2.getOrderNumber());

        ExerciseSetResponse exerciseSetResponse3 = workoutExerciseResponse2.getExerciseSetResponseList().get(0);
        assertEquals(1, exerciseSetResponse3.getOrderNumber());
        assertEquals("5-6", exerciseSetResponse3.getRir());
        assertEquals(5, exerciseSetResponse3.getReps());
        assertEquals(BigDecimal.valueOf(160.0), exerciseSetResponse3.getWeight());

        ExerciseSetResponse exerciseSetResponse4 = workoutExerciseResponse2.getExerciseSetResponseList().get(1);
        assertEquals(2, exerciseSetResponse4.getOrderNumber());
        assertEquals("2-3", exerciseSetResponse4.getRir());
        assertEquals(3, exerciseSetResponse4.getReps());
        assertEquals(BigDecimal.valueOf(180.0), exerciseSetResponse4.getWeight());
    }


    // Выброс исключения при несуществующем упражнении + откат транзакции
    @Test
    @DisplayName("Should throw an exception when an exercise does not exist")
    void createWorkout_WhenExerciseDoesNotExist_ThrowsException() {
        CreateWorkoutRequest request = createWorkoutRequest();
        request.getWorkoutExerciseRequestList()
                .get(1)
                .setExerciseId(999L);

        assertThrows(
                ExerciseNotFoundException.class,
                () -> workoutService.createWorkout(request, user.getId())
        );

        assertEquals(0, workoutRepository.count());
        assertEquals(0, workoutExerciseRepository.count());
        assertEquals(0, exerciseSetRepository.count());
    }

    // Проверка, что после сохранения данные действительно читаются из PostgreSQL
    @Test
    @DisplayName("Should read saved workout data from PostgreSQL")
    void createWorkout_ShouldReadSavedDataFromPostgres() {

        CreateWorkoutRequest request = createWorkoutRequest();

        workoutService.createWorkout(request, user.getId());

        // Очищаем persistence context, чтобы не читать сущности из кэша JPA
        entityManager.clear();

        assertEquals(1, workoutRepository.count());
        assertEquals(2, workoutExerciseRepository.count());
        assertEquals(4, exerciseSetRepository.count());

        List<Map<String, Object>> workouts =
                jdbcTemplate.queryForList("SELECT * FROM workout");

        assertEquals(1, workouts.size());
        assertEquals("Первая тренировка", workouts.get(0).get("notes"));
        assertEquals(
                LocalDate.now(),
                ((java.sql.Date) workouts.get(0).get("date")).toLocalDate()
        );

        List<Map<String, Object>> workoutExercises =
                jdbcTemplate.queryForList("SELECT * FROM workout_exercise");

        assertEquals(2, workoutExercises.size());

        List<Map<String, Object>> exerciseSets =
                jdbcTemplate.queryForList(
                        "SELECT * FROM exercise_set ORDER BY order_number"
                );

        assertEquals(4, exerciseSets.size());
    }



    private CreateExerciseSetRequest createExerciseSetRequest(double weight, int reps, String rir) {

        CreateExerciseSetRequest request = new CreateExerciseSetRequest();

        request.setWeight(BigDecimal.valueOf(weight));
        request.setReps(reps);
        request.setRir(rir);

        return request;
    }

    private CreateWorkoutExerciseRequest createWorkoutExerciseRequest(List<CreateExerciseSetRequest> list, Long id) {

        CreateWorkoutExerciseRequest request = new CreateWorkoutExerciseRequest();

        request.setExerciseSetRequestList(list);
        request.setExerciseId(id);

        return request;
    }

    @Test
    @DisplayName("Should find workout by ID")
    void findWorkoutById_ReturnsWorkout() {
        WorkoutResponse createdWorkout =
                workoutService.createWorkout(createWorkoutRequest(), user.getId());

        entityManager.clear();

        WorkoutResponse foundWorkout =
                workoutService.findWorkoutById(createdWorkout.getId(), user.getId());

        assertNotNull(foundWorkout);
        assertEquals(createdWorkout.getId(), foundWorkout.getId());
        assertEquals(LocalDate.now(), foundWorkout.getDate());
        assertEquals("Первая тренировка", foundWorkout.getNotes());
        assertEquals(2, foundWorkout.getWorkoutExerciseResponseList().size());
        assertEquals(4,
                foundWorkout.getWorkoutExerciseResponseList()
                        .stream()
                        .mapToInt(exercise ->
                                exercise.getExerciseSetResponseList().size())
                        .sum());
    }

    @Test
    @DisplayName("Should throw exception when workout does not exist")
    void findWorkoutById_WhenWorkoutDoesNotExist_ThrowsException() {
        assertThrows(
                WorkoutNotFoundException.class,
                () -> workoutService.findWorkoutById(999L, user.getId())
        );
    }

    @Test
    @DisplayName("Should patch workout date and notes")
    void updateWorkout_UpdatesDateAndNotes() {
        WorkoutResponse createdWorkout =
                workoutService.createWorkout(createWorkoutRequest(), user.getId());

        Long workoutId = createdWorkout.getId();
        LocalDate newDate = LocalDate.of(2026, 11, 2);

        PatchWorkoutRequest request = new PatchWorkoutRequest();
        request.setDate(newDate);
        request.setNotes("Обновлённая тренировка");

        WorkoutResponse patchedWorkout =
                workoutService.updateWorkout(workoutId, request, user.getId());

        assertEquals(workoutId, patchedWorkout.getId());
        assertEquals(newDate, patchedWorkout.getDate());
        assertEquals("Обновлённая тренировка", patchedWorkout.getNotes());
        assertEquals(2, patchedWorkout.getWorkoutExerciseResponseList().size());
        assertEquals(4,
                patchedWorkout.getWorkoutExerciseResponseList()
                        .stream()
                        .mapToInt(exercise ->
                                exercise.getExerciseSetResponseList().size())
                        .sum());
    }

    @Test
    @DisplayName("Should patch only workout date")
    void updateWorkout_UpdatesOnlyDate() {
        WorkoutResponse createdWorkout =
                workoutService.createWorkout(createWorkoutRequest(), user.getId());

        PatchWorkoutRequest request = new PatchWorkoutRequest();
        request.setDate(LocalDate.of(2026, 11, 2));

        WorkoutResponse patchedWorkout =
                workoutService.updateWorkout(createdWorkout.getId(), request, user.getId());

        assertEquals(LocalDate.of(2026, 11, 2), patchedWorkout.getDate());
        assertEquals("Первая тренировка", patchedWorkout.getNotes());
    }

    @Test
    @DisplayName("Should patch only workout notes")
    void updateWorkout_UpdatesOnlyNotes() {
        WorkoutResponse createdWorkout =
                workoutService.createWorkout(createWorkoutRequest(), user.getId());

        PatchWorkoutRequest request = new PatchWorkoutRequest();
        request.setNotes("Только новые заметки");

        WorkoutResponse patchedWorkout =
                workoutService.updateWorkout(createdWorkout.getId(), request, user.getId());

        assertEquals(LocalDate.now(), patchedWorkout.getDate());
        assertEquals("Только новые заметки", patchedWorkout.getNotes());
    }

    @Test
    @DisplayName("Should throw exception when patching nonexistent workout")
    void updateWorkout_WhenWorkoutDoesNotExist_ThrowsException() {
        PatchWorkoutRequest request = new PatchWorkoutRequest();
        request.setNotes("Новая заметка");

        assertThrows(
                WorkoutNotFoundException.class,
                () -> workoutService.updateWorkout(999L, request, user.getId())
        );
    }

    @Test
    @DisplayName("Should persist patched workout data")
    void updateWorkout_ShouldPersistChanges() {
        WorkoutResponse createdWorkout =
                workoutService.createWorkout(createWorkoutRequest(), user.getId());

        PatchWorkoutRequest request = new PatchWorkoutRequest();
        request.setDate(LocalDate.of(2026, 11, 2));
        request.setNotes("Сохранённые изменения");

        workoutService.updateWorkout(createdWorkout.getId(), request, user.getId());

        entityManager.clear();

        WorkoutResponse savedWorkout =
                workoutService.findWorkoutById(createdWorkout.getId(), user.getId());

        assertEquals(LocalDate.of(2026, 11, 2), savedWorkout.getDate());
        assertEquals("Сохранённые изменения", savedWorkout.getNotes());
    }

    @Test
    @DisplayName("Should clear workout notes when notes is explicitly null")
    void updateWorkout_WhenNotesIsNull_ClearsNotes() {
        WorkoutResponse createdWorkout =
                workoutService.createWorkout(createWorkoutRequest(), user.getId());

        PatchWorkoutRequest request = new PatchWorkoutRequest();
        request.setNotes(null);

        assertTrue(request.areNotesProvided());

        WorkoutResponse patchedWorkout =
                workoutService.updateWorkout(createdWorkout.getId(), request, user.getId());

        assertEquals("", patchedWorkout.getNotes());
        assertEquals(LocalDate.now(), patchedWorkout.getDate());
        assertEquals(2, patchedWorkout.getWorkoutExerciseResponseList().size());
    }

    @Test
    @DisplayName("Should preserve notes when notes field is absent")
    void updateWorkout_WhenNotesIsAbsent_PreservesNotes() {
        WorkoutResponse createdWorkout =
                workoutService.createWorkout(createWorkoutRequest(), user.getId());

        PatchWorkoutRequest request = new PatchWorkoutRequest();
        request.setDate(LocalDate.of(2026, 11, 2));

        assertFalse(request.areNotesProvided());

        WorkoutResponse patchedWorkout =
                workoutService.updateWorkout(createdWorkout.getId(), request, user.getId());

        assertEquals(LocalDate.of(2026, 11, 2), patchedWorkout.getDate());
        assertEquals("Первая тренировка", patchedWorkout.getNotes());
    }

    @Test
    @DisplayName("Should persist cleared workout notes")
    void updateWorkout_WhenNotesIsNull_PersistsClearedNotes() {
        WorkoutResponse createdWorkout =
                workoutService.createWorkout(createWorkoutRequest(), user.getId());

        PatchWorkoutRequest request = new PatchWorkoutRequest();
        request.setNotes(null);

        workoutService.updateWorkout(createdWorkout.getId(), request, user.getId());

        entityManager.clear();

        WorkoutResponse savedWorkout =
                workoutService.findWorkoutById(createdWorkout.getId(), user.getId());

        assertEquals("", savedWorkout.getNotes());
    }

    @Test
    @DisplayName("Should successfully delete workout")
    void deleteWorkout_returnsVoid() {
        WorkoutResponse createdWorkout =
                workoutService.createWorkout(createWorkoutRequest(), user.getId());

        entityManager.clear();

        workoutService.deleteWorkout(createdWorkout.getId(), user.getId());

        assertThrows(WorkoutNotFoundException.class, () -> {
            workoutService.findWorkoutById(createdWorkout.getId(), user.getId());
        });
    }

    @Test
    @DisplayName("Should delete workout with exercises and sets")
    void deleteWorkout_DeletesWorkoutGraph() {
        WorkoutResponse createdWorkout =
                workoutService.createWorkout(createWorkoutRequest(), user.getId());

        Long workoutId = createdWorkout.getId();

        assertEquals(1, workoutRepository.count());
        assertEquals(2, workoutExerciseRepository.count());
        assertEquals(4, exerciseSetRepository.count());

        workoutService.deleteWorkout(workoutId, user.getId());

        entityManager.clear();

        assertEquals(0, workoutRepository.count());
        assertEquals(0, workoutExerciseRepository.count());
        assertEquals(0, exerciseSetRepository.count());
    }

    @Test
    void findAll_FiltersByInclusiveDatesAndOwner() {
        LocalDate early = LocalDate.of(1969, 12, 31);
        LocalDate middle = LocalDate.of(2026, 11, 2);
        LocalDate late = LocalDate.of(2101, 1, 1);
        for (LocalDate date : List.of(early, middle, late)) {
            CreateWorkoutRequest request = createWorkoutRequest();
            request.setDate(date);
            workoutService.createWorkout(request, user.getId());
        }

        assertEquals(List.of(early, middle, late), dates(null, null));
        assertEquals(List.of(middle, late), dates(middle, null));
        assertEquals(List.of(early, middle), dates(null, middle));
        assertEquals(List.of(early, middle), dates(early, middle));
        assertEquals(List.of(middle), dates(middle, middle));
        assertTrue(dates(middle.plusDays(1), late.minusDays(1)).isEmpty());
        assertTrue(workoutService.findAll(-1L, early, late).isEmpty());
        assertThrows(InvalidWorkoutDateRangeException.class, () -> dates(late, early));
    }

    private List<LocalDate> dates(LocalDate from, LocalDate to) {
        return workoutService.findAll(user.getId(), from, to).stream()
                .map(ShortWorkoutResponse::getDate).toList();
    }

    @Test
    @DisplayName("Should return all workouts as short responses")
    void findAll_ReturnsShortWorkoutResponses() {
        WorkoutResponse first =
                workoutService.createWorkout(createWorkoutRequest(), user.getId());

        CreateWorkoutRequest secondRequest = createWorkoutRequest();
        secondRequest.setDate(LocalDate.of(2026, 11, 2));
        secondRequest.setNotes("Вторая тренировка");

        WorkoutResponse second =
                workoutService.createWorkout(secondRequest, user.getId());

        List<ShortWorkoutResponse> workouts = workoutService.findAll(user.getId(), null, null);

        assertEquals(2, workouts.size());
        assertEquals(first.getId(), workouts.get(0).getId());
        assertEquals(first.getDate(), workouts.get(0).getDate());
        assertEquals(second.getId(), workouts.get(1).getId());
        assertEquals(second.getDate(), workouts.get(1).getDate());
    }

    @ParameterizedTest
    @ValueSource(strings = {
            "UPDATE workout SET notes = repeat('x', 256)",
            "UPDATE workout_exercise SET order_number = 0",
            "UPDATE workout_exercise SET order_number = 1",
            "UPDATE exercise_set SET order_number = -1",
            "UPDATE exercise_set SET order_number = 1",
            "UPDATE exercise_set SET reps = 0",
            "UPDATE exercise_set SET weight = 0",
            "UPDATE exercise_set SET rir = '5-2'",
            "UPDATE exercise_set SET rir = '100'"
    })
    void databaseRejectsInvalidWorkoutData(String sql) {
        workoutService.createWorkout(createWorkoutRequest(), user.getId());
        assertThrows(DataIntegrityViolationException.class, () -> jdbcTemplate.update(sql));
    }

    @Test
    void replaceWorkout_UsesArrayPositionsAndPersistsNewIds() {
        Long id = workoutService.createWorkout(createWorkoutRequest(), user.getId()).getId();
        CreateWorkoutRequest replacement = createWorkoutRequest();
        var exercises = replacement.getWorkoutExerciseRequestList();
        java.util.Collections.reverse(exercises);
        exercises.forEach(exercise -> exercise.setOrderNumber(7));
        var sets = exercises.get(0).getExerciseSetRequestList();
        java.util.Collections.reverse(sets);
        sets.forEach(set -> set.setOrderNumber(3));
        sets.get(0).setWeight(null);
        sets.get(0).setRir(null);

        var response = workoutService.replaceWorkout(id, replacement, user.getId());
        var saved = workoutService.findWorkoutById(id, user.getId()).getWorkoutExerciseResponseList();
        assertEquals(exercise2.getId(), saved.get(0).getExerciseId());
        assertEquals(exercise1.getId(), saved.get(1).getExerciseId());
        assertEquals(1, saved.get(0).getOrderNumber());
        assertEquals(2, saved.get(1).getOrderNumber());
        var savedSets = saved.get(0).getExerciseSetResponseList();
        assertEquals(3, savedSets.get(0).getReps());
        assertEquals(1, savedSets.get(0).getOrderNumber());
        assertEquals(2, savedSets.get(1).getOrderNumber());
        assertNull(savedSets.get(0).getWeight());
        assertNull(savedSets.get(0).getRir());
        var returned = response.getWorkoutExerciseResponseList().get(0);
        assertEquals(saved.get(0).getId(), returned.getId());
        assertEquals(savedSets.get(0).getId(), returned.getExerciseSetResponseList().get(0).getId());
    }

    @Test
    void replaceWorkout_RollsBackRemovalWhenExerciseDoesNotExist() {
        var original = workoutService.createWorkout(createWorkoutRequest(), user.getId());
        var replacement = createWorkoutRequest();
        replacement.getWorkoutExerciseRequestList().get(1).setExerciseId(Long.MAX_VALUE);

        assertThrows(ExerciseNotFoundException.class, () ->
                workoutService.replaceWorkout(original.getId(), replacement, user.getId()));

        var saved = workoutService.findWorkoutById(original.getId(), user.getId());
        assertEquals(2, saved.getWorkoutExerciseResponseList().size());
        assertEquals(original.getWorkoutExerciseResponseList().get(0).getId(),
                saved.getWorkoutExerciseResponseList().get(0).getId());
        assertEquals(4, exerciseSetRepository.count());
    }

    @Test
    @DisplayName("Should replace workout contents")
    void replaceWorkout_ReplacesWorkoutGraph() {
        WorkoutResponse createdWorkout =
                workoutService.createWorkout(createWorkoutRequest(), user.getId());

        CreateWorkoutRequest replacementRequest = createWorkoutRequest();
        replacementRequest.setDate(LocalDate.of(2026, 11, 2));
        replacementRequest.setNotes("Заменённая тренировка");

        replacementRequest.getWorkoutExerciseRequestList()
                .remove(1);

        WorkoutResponse replacedWorkout =
                workoutService.replaceWorkout(
                        createdWorkout.getId(),
                        replacementRequest,
                        user.getId()
                );

        assertEquals(createdWorkout.getId(), replacedWorkout.getId());
        assertEquals(LocalDate.of(2026, 11, 2), replacedWorkout.getDate());
        assertEquals("Заменённая тренировка", replacedWorkout.getNotes());
        assertEquals(1, replacedWorkout.getWorkoutExerciseResponseList().size());
        assertEquals(2,
                replacedWorkout.getWorkoutExerciseResponseList()
                        .get(0)
                        .getExerciseSetResponseList()
                        .size());

        assertEquals(1, workoutRepository.count());
        assertEquals(1, workoutExerciseRepository.count());
        assertEquals(2, exerciseSetRepository.count());
    }

    @Test
    @DisplayName("Should throw exception when replacing nonexistent workout")
    void replaceWorkout_WhenWorkoutDoesNotExist_ThrowsException() {
        assertThrows(
                WorkoutNotFoundException.class,
                () -> workoutService.replaceWorkout(
                        999L,
                        createWorkoutRequest(),
                        user.getId()
                )
        );
    }
}
