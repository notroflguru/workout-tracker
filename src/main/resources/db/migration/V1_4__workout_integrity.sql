-- Preserve the existing display order. Resolve ties by insertion id.
WITH positions AS (
    SELECT id, row_number() OVER (PARTITION BY workout_id ORDER BY order_number, id) AS position
    FROM workout_exercise
)
UPDATE workout_exercise AS we
SET order_number = p.position
FROM positions AS p
WHERE we.id = p.id AND we.order_number <> p.position;

WITH positions AS (
    SELECT id, row_number() OVER (PARTITION BY workout_exercise_id ORDER BY order_number, id) AS position
    FROM exercise_set
)
UPDATE exercise_set AS es
SET order_number = p.position
FROM positions AS p
WHERE es.id = p.id AND es.order_number <> p.position;

ALTER TABLE workout
    ADD CONSTRAINT chk_workout_notes_length CHECK (char_length(notes) <= 255);

ALTER TABLE workout_exercise
    ADD CONSTRAINT chk_workout_exercise_order CHECK (order_number > 0),
    ADD CONSTRAINT uq_workout_exercise_order UNIQUE (workout_id, order_number);

ALTER TABLE exercise_set
    ADD CONSTRAINT chk_exercise_set_order CHECK (order_number > 0),
    ADD CONSTRAINT uq_exercise_set_order UNIQUE (workout_exercise_id, order_number),
    ADD CONSTRAINT chk_exercise_set_reps CHECK (reps > 0),
    ADD CONSTRAINT chk_exercise_set_weight CHECK (weight IS NULL OR (weight > 0 AND weight <> 'NaN')),
    ADD CONSTRAINT chk_exercise_set_rir CHECK (
        CASE
            WHEN rir IS NULL THEN true
            WHEN rir ~ '^[0-9]{1,2}$' THEN true
            WHEN rir ~ '^[0-9]{1,2}-[0-9]{1,2}$'
                THEN split_part(rir, '-', 1)::int <= split_part(rir, '-', 2)::int
            ELSE false
        END
    );

CREATE INDEX idx_workout_user_date ON workout (user_id, date DESC, id DESC);
CREATE INDEX idx_workout_exercise_exercise ON workout_exercise (exercise_id);
