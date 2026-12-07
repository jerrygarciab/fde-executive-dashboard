import { describe, expect, it } from 'vitest';
import { demandRows, levelsOf, peopleDetail, revenueRows, submissionGaps, supplyRows, trainingRows, ALL_LEVELS } from '../../src/domains/detailQueries';
import { back, backLabel, openHistory, openRecord, openSection } from '../../src/app/navigation';
import { approvedPolicy } from '../fixtures/builders';
import { workingSetOf } from '../fixtures/helpers';
import type { Scope } from '../../src/app/scope';

const ws = workingSetOf();
const policy = approvedPolicy();
const all: Scope = { quarter: 'FY27 Q2', region: 'All Regions' };
const snap = '2026-12-04';

describe('people and supply detail', () => {
  it('lists each EID once and filters by level only inside detail', () => {
    expect(peopleDetail(ws.records, all)).toHaveLength(12);
    expect(peopleDetail(ws.records, all, 'L6').map((p) => p.level)).toEqual(['L6', 'L6', 'L6', 'L6']);
    expect(levelsOf(ws.records.people)).toEqual(['L5', 'L6']);
    expect(peopleDetail(ws.records, { ...all, region: 'Canada' }, ALL_LEVELS)).toHaveLength(3);
  });

  it('keeps one row per EID for multi-assignment people and still counts them once as staffed', () => {
    const records = {
      ...ws.records,
      staffing: [
        ...ws.records.staffing,
        { ...ws.records.staffing[0]!, assignmentId: 'ASG-SECOND', project: 'Project Second', recordUid: 'extra-1' },
      ],
    };
    const rows = supplyRows(records, snap, all);
    expect(rows).toHaveLength(12);
    const p1 = rows.find((r) => r.person.eid === 'SYN-001')!;
    expect(p1.assignments).toHaveLength(2);
    expect(p1.staffed).toBe(true);
    expect(rows.filter((r) => r.staffed)).toHaveLength(7);
  });

  it('shows partially allocated people as staffed', () => {
    const rows = supplyRows(ws.records, snap, all);
    expect(rows.find((r) => r.person.eid === 'SYN-002')!.staffed).toBe(true);
    expect(rows.find((r) => r.person.eid === 'SYN-003')!.staffed).toBe(false);
  });

  it('lists demand by region with eligibility and unmatched opportunities', () => {
    const d = demandRows(ws.records, { ...all, region: 'US' }, policy);
    expect(d.map((x) => x.record.opportunityId)).toEqual(['SYN-OPP-1', 'SYN-OPP-5']);
    expect(d.find((x) => x.record.opportunityId === 'SYN-OPP-5')!.eligible).toBe(false);
    expect(d.every((x) => x.unmatched)).toBe(true);
  });
});

describe('revenue and training detail', () => {
  it('lists monthly submissions for the selected scope and flags missing submission data', () => {
    expect(revenueRows(ws.records, all)).toHaveLength(2);
    expect(revenueRows(ws.records, { ...all, region: 'US' })).toHaveLength(1);
    expect(revenueRows(ws.records, { ...all, quarter: 'FY27 Q3' })).toHaveLength(0);
    const rows = revenueRows(ws.records, all).map((r) => ({ ...r, record: { ...r.record, submissionDate: null } }));
    expect(submissionGaps(rows)).toHaveLength(2);
  });

  it('exposes the people behind a selected training location and stage', () => {
    const us = trainingRows(ws.records, all, policy, { location: 'US' });
    expect(us.map((r) => r.person.eid)).toEqual(['SYN-001', 'SYN-002', 'SYN-003']);
    const stage = trainingRows(ws.records, all, policy, { location: 'US', stage: 'inProgress' });
    expect(stage.map((r) => r.person.eid)).toEqual(['SYN-002']);
    expect(trainingRows(ws.records, all, policy, { stage: 'nearCompletion' })).toHaveLength(3);
    expect(trainingRows(ws.records, all, policy, {}, 'L6').every((r) => r.person.level === 'L6')).toBe(true);
    expect(trainingRows(ws.records, { ...all, region: 'Canada' }, policy)).toHaveLength(2);
  });
});

describe('navigation', () => {
  it('moves executive to section to record and back without touching scope', () => {
    const section = openSection('growth');
    const record = openRecord('growth', 'people', 'uid-1', section);
    expect(back(record)).toEqual(section);
    expect(back(section)).toEqual({ level: 'executive' });
    expect(backLabel(record)).toBe('01 · FDE Growth detail');
    expect(backLabel(section)).toBe('Executive Dashboard');
  });

  it('returns from a record opened in history to the history view', () => {
    const history = openHistory('snap-1');
    const record = openRecord('growth', 'people', 'uid-1', history);
    expect(back(record)).toEqual(history);
    expect(backLabel(record)).toBe('Population history');
    expect(backLabel(history)).toBe('FDE Growth detail');
  });

  it('keeps training selections in the navigation state', () => {
    expect(openSection('training', { trainingLocation: 'US', trainingStage: 'notStarted' })).toMatchObject({ trainingLocation: 'US', trainingStage: 'notStarted' });
  });
});
