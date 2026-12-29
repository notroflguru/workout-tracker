ALTER TABLE exercise
    ADD COLUMN author_id BIGINT;

ALTER TABLE exercise
    ADD CONSTRAINT fk_exercise_author
        FOREIGN KEY (author_id)
        REFERENCES users (id)
        ON DELETE SET NULL;