export const query = `WITH active AS (
 SELECT id, ticket_type, reception_attendance, coalesce(payment_status,'unpaid') pay,
 total_amount_jpy total, external_payment_id ext
 FROM applications
 WHERE coalesce(payment_status,'unpaid') NOT IN ('cancelled','refunded')
 AND coalesce(status,'') NOT IN ('cancelled','refunded')
 AND cancelled_at IS NULL AND refunded_at IS NULL
 AND NOT (coalesce(payment_method,'')='stripe_checkout'
 AND coalesce(payment_status,'unpaid') IN ('unpaid','pending')
 AND application_received_email_sent_at IS NULL)
), people AS (
 SELECT id, ticket_type, pay, total, reception_attendance reception, 1 main FROM active
 WHERE ticket_type NOT LIKE 'absent_donation_%'
 UNION ALL
 SELECT a.id,a.ticket_type,a.pay,a.total,c.reception_attendance,0
 FROM companions c JOIN active a ON c.application_id=a.id
 WHERE a.ticket_type NOT LIKE 'absent_donation_%'
), base AS (
 SELECT a.id,a.pay,a.total,a.ext,coalesce(sum(CASE WHEN u.applied_at IS NOT NULL
 THEN u.amount_jpy-u.refunded_amount_jpy ELSE 0 END),0) extra
 FROM active a LEFT JOIN application_plan_upgrades u ON a.id=u.application_id
 GROUP BY a.id
), ledger AS (
 SELECT coalesce((SELECT p.stripe_payment_intent_id FROM payments p
 WHERE p.application_id=b.id AND p.status='paid' AND p.payment_provider='stripe'
 AND (b.ext IS NULL OR b.ext=p.stripe_payment_intent_id OR b.ext NOT LIKE 'pi_%') ORDER BY p.created_at DESC LIMIT 1),
 CASE WHEN b.ext LIKE 'pi_%' THEN b.ext END) intent, b.total-b.extra amount, 'base' kind
 FROM base b WHERE b.pay='paid' AND b.total>0
 UNION ALL
 SELECT u.stripe_payment_intent_id,u.amount_jpy-u.refunded_amount_jpy,'upgrade'
 FROM application_plan_upgrades u JOIN active a ON a.id=u.application_id
 WHERE u.applied_at IS NOT NULL AND u.amount_jpy>u.refunded_amount_jpy
)
SELECT (SELECT json_group_array(json_array(ticket_type='current_student',pay,total=0,reception,main,n))
 FROM (SELECT ticket_type,pay,total,reception,main,count(*) n FROM people
 GROUP BY ticket_type,pay,total,reception,main)) counts,
 (SELECT json_group_array(json_array(intent,amount,kind)) FROM ledger) payments,
 (SELECT count(*) FROM application_plan_upgrades WHERE status='review') reviews`;
