exports.health = (req, res) => res.json({ success: true, data: { status: 'ok', service: 'certichain-backend', timestamp: new Date().toISOString() } });
