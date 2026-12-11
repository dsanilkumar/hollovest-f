BEGIN;
INSERT INTO leads VALUES ('L-T','T','1','t@example.com','Construction','x',1,'x','Website','New',NULL,NULL,now(),now());
UPDATE leads SET status='Qualified' WHERE id='L-T';
INSERT INTO lead_notes VALUES ('N-T','L-T',now(),'t','t');
DO $$
BEGIN
  IF (SELECT status FROM leads WHERE id='L-T') <> 'Qualified' THEN RAISE 'update failed'; END IF;
  BEGIN UPDATE leads SET status='Bogus' WHERE id='L-T'; RAISE 'status check missing'; EXCEPTION WHEN check_violation THEN NULL; END;
  BEGIN UPDATE leads SET employee_id='EMP-999' WHERE id='L-T'; RAISE 'foreign key missing'; EXCEPTION WHEN foreign_key_violation THEN NULL; END;
  BEGIN UPDATE appointments SET status='Bogus'; RAISE 'appointment check missing'; EXCEPTION WHEN check_violation THEN NULL; END;
  DELETE FROM leads WHERE id='L-T';
  IF EXISTS (SELECT 1 FROM lead_notes WHERE id='N-T') THEN RAISE 'cascade failed'; END IF;
END $$;
ROLLBACK;
