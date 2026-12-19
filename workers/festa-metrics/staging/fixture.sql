-- Only for a NEW empty disposable staging database. No real registrations.
CREATE TABLE applications(id,ticket_type,reception_attendance,payment_status,total_amount_jpy,external_payment_id,status,cancelled_at,refunded_at,payment_method,application_received_email_sent_at);
CREATE TABLE companions(application_id,reception_attendance);
CREATE TABLE payments(application_id,status,payment_provider,stripe_payment_intent_id,created_at);
CREATE TABLE application_plan_upgrades(application_id,status,stripe_payment_intent_id,amount_jpy,refunded_amount_jpy,applied_at);
INSERT INTO applications VALUES (1,'obog','attending','paid',15000,'pi_1','confirmed',null,null,'bank',1),
(2,'obog','attending','pending',1000,null,null,null,null,'bank',1),
(3,'current_student','without_reception','unpaid',0,null,null,null,null,'bank',1),
(4,'obog','attending','unpaid',1000,null,null,null,null,'stripe_checkout',null),
(5,'absent_donation_5000','without_reception','paid',5000,'pi_3',null,null,null,'bank',1),
(6,'obog','attending','refunded',12000,null,null,null,null,'bank',1),
(7,'obog','attending','partially_funded',10000,null,null,null,null,'bank',1);
INSERT INTO companions VALUES(1,'without_reception'),(1,'attending');
INSERT INTO payments VALUES(1,'paid','stripe','pi_1',1);
INSERT INTO application_plan_upgrades VALUES(1,'applied','pi_2',5000,0,1);
