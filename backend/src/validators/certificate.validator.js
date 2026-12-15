'use strict';
const ApiError = require('../utils/ApiError');
const required = {
  studentId: 120,
  studentName: 160,
  degree: 160,
  university: 180,
  field: 160
};
const isRealCalendarDate = value => {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
};

exports.issue = req => {
  const body = req.body || {};
  for (const [key, maxLength] of Object.entries(required)) {
    if (typeof body[key] !== 'string' || !body[key].trim() || body[key].trim().length > maxLength) {
      throw new ApiError(400, `${key} is required and must not exceed ${maxLength} characters`, 'VALIDATION_ERROR');
    }
  }
  if (typeof body.year !== 'string' || !/^\d{4}$/.test(body.year) || Number(body.year) < 1950 || Number(body.year) > 2100) throw new ApiError(400, 'year must be between 1950 and 2100', 'VALIDATION_ERROR');
  if (!isRealCalendarDate(body.issueDate)) {
    throw new ApiError(400, 'issueDate must be a real calendar date in YYYY-MM-DD format', 'VALIDATION_ERROR');
  }
  if (body.id !== undefined && (typeof body.id !== 'string' || !/^[A-Za-z0-9][A-Za-z0-9._-]{0,99}$/.test(body.id))) {
    throw new ApiError(400, 'id must be 1-100 characters and contain only letters, numbers, dots, underscores or hyphens', 'VALIDATION_ERROR');
  }
  if (body.issueDate > new Date().toISOString().slice(0, 10)) throw new ApiError(400, 'issueDate cannot be in the future', 'VALIDATION_ERROR');
  if (body.field !== undefined && (typeof body.field !== 'string' || body.field.length > 160)) {
    throw new ApiError(400, 'field must be a string of at most 160 characters', 'VALIDATION_ERROR');
  }
  if (body.notes !== undefined && (typeof body.notes !== 'string' || body.notes.length > 1000)) {
    throw new ApiError(400, 'notes must be a string of at most 1000 characters', 'VALIDATION_ERROR');
  }
};

exports.id = req => {
  const id = req.params.id;
  if (typeof id !== 'string' || !/^[A-Za-z0-9][A-Za-z0-9._-]{0,99}$/.test(id)) {
    throw new ApiError(400, 'Certificate ID must be 1-100 valid characters', 'VALIDATION_ERROR');
  }
};

exports.studentId = req => {
  const studentId = req.params.studentId;
  if (typeof studentId !== 'string' || !studentId.trim() || studentId.length > 120) {
    throw new ApiError(400, 'studentId is required and must not exceed 120 characters', 'VALIDATION_ERROR');
  }
};
