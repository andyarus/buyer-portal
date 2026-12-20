-- Serialise the capacity check and insertion, including requests from different functions.
CREATE OR REPLACE FUNCTION connectivity.store_probe(request_id uuid)
RETURNS TABLE(id uuid, "createdAt" timestamptz, inserted boolean)
LANGUAGE plpgsql VOLATILE SECURITY INVOKER
SET search_path = pg_catalog
AS $$
BEGIN
  PERFORM pg_advisory_xact_lock(68325, 1);
  DELETE FROM connectivity.probes AS p
    WHERE p.created_at <= now() - interval '24 hours';

  RETURN QUERY SELECT p.id, p.created_at, false
    FROM connectivity.probes AS p WHERE p.id = request_id;
  IF FOUND THEN RETURN; END IF;

  IF (SELECT count(*) FROM connectivity.probes) >= 1000 THEN
    RETURN;
  END IF;
  RETURN QUERY INSERT INTO connectivity.probes AS p(id)
    VALUES (request_id) RETURNING p.id, p.created_at, true;
END;
$$;
