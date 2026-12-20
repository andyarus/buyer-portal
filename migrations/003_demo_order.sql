-- Independent from the retired connectivity checks in 001 and 002.
CREATE SCHEMA IF NOT EXISTS portal;
-- statement
CREATE TABLE IF NOT EXISTS portal.demo_orders (
    number text PRIMARY KEY CHECK (number = '853933'),
    document jsonb NOT NULL,
    CHECK (document @> jsonb_build_object('number', number)),
    CHECK (document @> '{"payer":{"isFictional":true},"invoice":{"isTraining":true}}')
);
