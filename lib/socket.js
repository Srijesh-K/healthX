/**
 * Helper to safely access global Socket.io instance and emit events
 */
export function getIO() {
  if (typeof global !== 'undefined' && global.io) {
    return global.io;
  }
  return null;
}

export function emitCityFeed(event, payload) {
  const io = getIO();
  if (io) {
    io.to('city_feed').emit(event, payload);
  }
}

export function emitToHospital(hospitalId, event, payload) {
  const io = getIO();
  if (io) {
    io.to(`hospital_${hospitalId}`).emit(event, payload);
  }
}

export function emitToDispatcher(userId, event, payload) {
  const io = getIO();
  if (io) {
    io.to(`dispatcher_${userId}`).emit(event, payload);
  }
}
