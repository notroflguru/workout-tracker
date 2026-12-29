package notroflguru.workouttracker.workout.repository;

import notroflguru.workouttracker.workout.dto.response.ExerciseHistorySet;
import notroflguru.workouttracker.workout.model.Workout;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

public interface WorkoutRepository extends JpaRepository<Workout, Long> {

    @Query("""
            select new notroflguru.workouttracker.workout.dto.response.ExerciseHistorySet(
                w.id, w.date, e.orderNumber, s.orderNumber, s.weight, s.reps, s.rir)
            from ExerciseSet s
            join s.workoutExercise e
            join e.workout w
            where w.user.id = :userId and e.exercise.id = :exerciseId
            order by w.date desc, w.id desc, e.orderNumber, s.orderNumber
            """)
    List<ExerciseHistorySet> findExerciseHistory(@Param("userId") Long userId,
                                                 @Param("exerciseId") Long exerciseId);

    @Query("""
            select w from Workout w
            where w.user.id = :userId
              and w.date >= coalesce(:fromDate, w.date)
              and w.date <= coalesce(:toDate, w.date)
            order by w.id
            """)
    List<Workout> findByUserAndDateRange(@Param("userId") Long userId,
                                         @Param("fromDate") LocalDate from,
                                         @Param("toDate") LocalDate to);

    Optional<Workout> findWithExercisesByIdAndUser_Id(Long workoutId, Long userId);
    boolean existsByIdAndUser_Id(Long workoutId, Long userId);
    void deleteByIdAndUser_Id(Long workoutId, Long userId);
}
