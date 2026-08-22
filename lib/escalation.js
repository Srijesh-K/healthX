const mysql = require('mysql2/promise');

let escalationInterval = null;

async function checkAndEscalateReferrals(pool) {
  try {
    const [expiredRequests] = await pool.query(
      `SELECT r.*, u.name as requester_name 
       FROM hos_referral_requests r
       JOIN hos_users u ON u.id = r.requested_by
       WHERE r.status = 'pending' AND r.expires_at <= NOW()`
    );

    for (const req of expiredRequests) {
      console.log(`[Escalation] Referral #${req.id} for ${req.resource_type} expired at hospital #${req.target_hospital_id}`);

      // 1. Mark current request as expired
      await pool.query(
        `UPDATE hos_referral_requests SET status = 'expired', resolved_at = NOW() WHERE id = ?`,
        [req.id]
      );

      // 2. Insert into hos_referral_history
      await pool.query(
        `INSERT INTO hos_referral_history (referral_id, hospital_id, status) VALUES (?, ?, 'expired')`,
        [req.id, req.target_hospital_id]
      );

      // 3. Find hospitals already tried across referral chain
      const [historyRows] = await pool.query(
        `SELECT DISTINCT hospital_id FROM hos_referral_history WHERE referral_id = ?`,
        [req.id]
      );
      const triedHospitalIds = [req.target_hospital_id, ...historyRows.map(h => h.hospital_id)];

      // 4. Find next nearest hospital with available resource
      const originLat = req.origin_lat || 12.9716;
      const originLng = req.origin_lng || 77.5946;

      const placeholders = triedHospitalIds.map(() => '?').join(',');
      const [nextHospitals] = await pool.query(
        `SELECT h.*, r.available_count, r.total_count,
          (6371 * ACOS(
            LEAST(1.0, GREATEST(-1.0,
              COS(RADIANS(?)) * COS(RADIANS(h.latitude)) *
              COS(RADIANS(h.longitude) - RADIANS(?)) +
              SIN(RADIANS(?)) * SIN(RADIANS(h.latitude))
            ))
          )) AS distance_km
        FROM hos_hospitals h
        JOIN hos_resources r ON r.hospital_id = h.id AND r.resource_type = ?
        WHERE r.available_count > 0 AND h.id NOT IN (${placeholders})
        HAVING distance_km <= 50
        ORDER BY distance_km ASC
        LIMIT 1`,
        [originLat, originLng, originLat, req.resource_type, ...triedHospitalIds]
      );

      if (nextHospitals.length > 0) {
        const nextHospital = nextHospitals[0];
        const nextEscalationLevel = req.escalation_level + 1;
        const newExpiryMinutes = 2; // 2 minutes window per escalation level

        const [insertResult] = await pool.query(
          `INSERT INTO hos_referral_requests 
            (requested_by, patient_note, resource_type, criticality, origin_lat, origin_lng, target_hospital_id, status, escalation_level, expires_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, 'pending', ?, DATE_ADD(NOW(), INTERVAL ? MINUTE))`,
          [
            req.requested_by,
            `${req.patient_note} (Escalated from #${req.id})`,
            req.resource_type,
            req.criticality,
            originLat,
            originLng,
            nextHospital.id,
            nextEscalationLevel,
            newExpiryMinutes
          ]
        );

        const newReferralId = insertResult.insertId;

        // Copy history trail to new referral
        for (const hid of triedHospitalIds) {
          await pool.query(
            `INSERT INTO hos_referral_history (referral_id, hospital_id, status) VALUES (?, ?, 'expired')`,
            [newReferralId, hid]
          );
        }

        console.log(`[Escalation] Auto-escalated to Hospital #${nextHospital.id} (${nextHospital.name}) as Referral #${newReferralId}`);

        // Emit socket notifications
        if (global.io) {
          const payload = {
            id: newReferralId,
            requested_by: req.requested_by,
            requester_name: req.requester_name,
            patient_note: `${req.patient_note} (Escalated from #${req.id})`,
            resource_type: req.resource_type,
            criticality: req.criticality,
            target_hospital_id: nextHospital.id,
            hospital_name: nextHospital.name,
            escalation_level: nextEscalationLevel,
            status: 'pending',
            distance_km: nextHospital.distance_km,
            created_at: new Date().toISOString()
          };

          // Notify new target hospital
          global.io.to(`hospital_${nextHospital.id}`).emit('referral:new', payload);

          // Notify dispatcher
          global.io.to(`dispatcher_${req.requested_by}`).emit('referral:status', {
            id: req.id,
            new_referral_id: newReferralId,
            status: 'escalated',
            next_hospital_name: nextHospital.name,
            escalation_level: nextEscalationLevel
          });

          // Also broadcast to city feed for live monitors
          global.io.to('city_feed').emit('referral:escalated', payload);
        }
      } else {
        console.log(`[Escalation] No alternate hospital with available ${req.resource_type} within range for Referral #${req.id}`);
        
        await pool.query(
          `UPDATE hos_referral_requests SET status = 'escalated', resolved_at = NOW() WHERE id = ?`,
          [req.id]
        );

        if (global.io) {
          global.io.to(`dispatcher_${req.requested_by}`).emit('referral:status', {
            id: req.id,
            status: 'escalated',
            note: 'All available nearby hospitals exhausted.'
          });
        }
      }
    }
  } catch (error) {
    console.error('[Escalation] Error in watcher interval:', error.message);
  }
}

function startEscalationWatcher(pool) {
  if (escalationInterval) {
    clearInterval(escalationInterval);
  }

  console.log('[Escalation] Starting auto-escalation watcher (polling DB every 15s)...');
  escalationInterval = setInterval(() => {
    checkAndEscalateReferrals(pool);
  }, 15000);
}

module.exports = {
  startEscalationWatcher,
  checkAndEscalateReferrals
};
