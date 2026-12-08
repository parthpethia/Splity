#!/usr/bin/env -S node
import type { Contract as End } from '../../snapshots/f7feaac6dd2622c5540ed6293c610fbbce28f5738a06a9f5fc2269e719c5ef64/contract';
import endContract from '../../snapshots/f7feaac6dd2622c5540ed6293c610fbbce28f5738a06a9f5fc2269e719c5ef64/contract.json' with { type: 'json' };
import {
  Migration,
  MigrationCLI,
  col,
  fn,
  lit,
  primaryKey,
  sql,
} from '@prisma/orm-postgres/migration';

export default class M extends Migration<never, End> {
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.createSchema({ schema: 'public' }),
      this.createNativeEnumType({
        schema: 'public',
        typeName: 'ActivityType',
        members: [
          'UPDATE_GROUP',
          'CREATE_EXPENSE',
          'UPDATE_EXPENSE',
          'DELETE_EXPENSE',
          'COMMENT_EXPENSE',
          'SCHEDULE_GROUP_DELETION',
          'RESTORE_GROUP',
        ],
      }),
      this.createNativeEnumType({
        schema: 'public',
        typeName: 'RecurrenceRule',
        members: ['NONE', 'DAILY', 'WEEKLY', 'MONTHLY', 'YEARLY'],
      }),
      this.createNativeEnumType({
        schema: 'public',
        typeName: 'SplitMode',
        members: ['EVENLY', 'BY_SHARES', 'BY_PERCENTAGE', 'BY_AMOUNT'],
      }),
      this.createTable({
        schema: 'public',
        table: 'Activity',
        columns: [
          col('activityType', '"ActivityType"', {
            notNull: true,
            codecRef: { codecId: 'pg/enum@1', typeParams: { typeName: 'ActivityType' } },
          }),
          col('data', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('expenseId', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('groupId', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('id', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('participantId', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('time', 'timestamp(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamp-date@1', typeParams: { precision: 3 } },
          }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'Category',
        columns: [
          col('grouping', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('id', 'SERIAL', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('name', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'Expense',
        columns: [
          col('amount', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('categoryId', 'int4', {
            notNull: true,
            default: lit(0),
            codecRef: { codecId: 'pg/int4@1' },
          }),
          col('conversionRate', 'numeric(65,30)', {
            codecRef: { codecId: 'pg/numeric@1', typeParams: { precision: 65, scale: 30 } },
          }),
          col('createdAt', 'timestamp(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamp-date@1', typeParams: { precision: 3 } },
          }),
          col('expenseDate', 'date', {
            notNull: true,
            default: fn(sql`CURRENT_DATE`),
            codecRef: { codecId: 'pg/date-string@1' },
          }),
          col('groupId', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('id', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('isReimbursement', 'bool', {
            notNull: true,
            default: lit(false),
            codecRef: { codecId: 'pg/bool@1' },
          }),
          col('items', 'jsonb', { codecRef: { codecId: 'pg/jsonb@1' } }),
          col('notes', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('originalAmount', 'int4', { codecRef: { codecId: 'pg/int4@1' } }),
          col('originalCurrency', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('paidById', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('recurrenceRule', '"RecurrenceRule"', {
            default: lit('NONE'),
            codecRef: { codecId: 'pg/enum@1', typeParams: { typeName: 'RecurrenceRule' } },
          }),
          col('recurringExpenseLinkId', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('splitMode', '"SplitMode"', {
            notNull: true,
            default: lit('EVENLY'),
            codecRef: { codecId: 'pg/enum@1', typeParams: { typeName: 'SplitMode' } },
          }),
          col('title', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'ExpenseComment',
        columns: [
          col('authorName', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('content', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('createdAt', 'timestamp(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamp-date@1', typeParams: { precision: 3 } },
          }),
          col('expenseId', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('id', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('participantId', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('userId', 'text', { codecRef: { codecId: 'pg/text@1' } }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'ExpenseDocument',
        columns: [
          col('expenseId', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('height', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('id', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('url', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('width', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'ExpensePaidFor',
        columns: [
          col('expenseId', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('participantId', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('shares', 'int4', {
            notNull: true,
            default: lit(1),
            codecRef: { codecId: 'pg/int4@1' },
          }),
        ],
        constraints: [primaryKey(['expenseId', 'participantId'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'ExpensePayer',
        columns: [
          col('amount', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('expenseId', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('participantId', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
        ],
        constraints: [primaryKey(['expenseId', 'participantId'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'Friend',
        columns: [
          col('createdAt', 'timestamp(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamp-date@1', typeParams: { precision: 3 } },
          }),
          col('directGroupId', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('email', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('friendUserId', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('id', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('name', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('userId', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'Group',
        columns: [
          col('createdAt', 'timestamp(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamp-date@1', typeParams: { precision: 3 } },
          }),
          col('createdByUserId', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('currency', 'text', {
            notNull: true,
            default: lit('₹'),
            codecRef: { codecId: 'pg/text@1' },
          }),
          col('currencyCode', 'text', { default: lit('INR'), codecRef: { codecId: 'pg/text@1' } }),
          col('deleteAt', 'timestamp(3)', {
            codecRef: { codecId: 'pg/timestamp-date@1', typeParams: { precision: 3 } },
          }),
          col('groupType', 'text', {
            notNull: true,
            default: lit('other'),
            codecRef: { codecId: 'pg/text@1' },
          }),
          col('id', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('information', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('isDirect', 'bool', {
            notNull: true,
            default: lit(false),
            codecRef: { codecId: 'pg/bool@1' },
          }),
          col('name', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('simplifyDebts', 'bool', {
            notNull: true,
            default: lit(true),
            codecRef: { codecId: 'pg/bool@1' },
          }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'Participant',
        columns: [
          col('email', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('groupId', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('id', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('name', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('userId', 'text', { codecRef: { codecId: 'pg/text@1' } }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'RecurringExpenseLink',
        columns: [
          col('anchorDay', 'int4', { codecRef: { codecId: 'pg/int4@1' } }),
          col('currentFrameExpenseId', 'text', {
            notNull: true,
            codecRef: { codecId: 'pg/text@1' },
          }),
          col('groupId', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('id', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('nextExpenseCreatedAt', 'timestamp(3)', {
            codecRef: { codecId: 'pg/timestamp-date@1', typeParams: { precision: 3 } },
          }),
          col('nextExpenseDate', 'timestamp(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamp-date@1', typeParams: { precision: 3 } },
          }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'UserGroup',
        columns: [
          col('createdAt', 'timestamp(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamp-date@1', typeParams: { precision: 3 } },
          }),
          col('groupId', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('id', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('isArchived', 'bool', {
            notNull: true,
            default: lit(false),
            codecRef: { codecId: 'pg/bool@1' },
          }),
          col('isStarred', 'bool', {
            notNull: true,
            default: lit(false),
            codecRef: { codecId: 'pg/bool@1' },
          }),
          col('userId', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createIndex({
        schema: 'public',
        table: 'ExpenseComment',
        index: 'ExpenseComment_expenseId_createdAt_idx',
        columns: ['expenseId', 'createdAt'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'Friend',
        index: 'Friend_friendUserId_idx',
        columns: ['friendUserId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'Friend',
        index: 'Friend_userId_idx',
        columns: ['userId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'Participant',
        index: 'Participant_groupId_userId_key',
        columns: ['groupId', 'userId'],
        extras: { unique: true },
      }),
      this.createIndex({
        schema: 'public',
        table: 'Participant',
        index: 'Participant_userId_idx',
        columns: ['userId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'RecurringExpenseLink',
        index: 'RecurringExpenseLink_currentFrameExpenseId_key',
        columns: ['currentFrameExpenseId'],
        extras: { unique: true },
      }),
      this.createIndex({
        schema: 'public',
        table: 'RecurringExpenseLink',
        index: 'RecurringExpenseLink_groupId_idx',
        columns: ['groupId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'RecurringExpenseLink',
        index: 'RecurringExpenseLink_groupId_nextExpenseCreatedAt_nextExpen_idx',
        columns: ['groupId', 'nextExpenseCreatedAt', 'nextExpenseDate'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'UserGroup',
        index: 'UserGroup_userId_groupId_key',
        columns: ['userId', 'groupId'],
        extras: { unique: true },
      }),
      this.createIndex({
        schema: 'public',
        table: 'UserGroup',
        index: 'UserGroup_userId_idx',
        columns: ['userId'],
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'Activity',
        foreignKey: {
          name: 'Activity_groupId_fkey',
          columns: ['groupId'],
          references: { schema: 'public', table: 'Group', columns: ['id'] },
          onDelete: 'cascade',
          onUpdate: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'Expense',
        foreignKey: {
          name: 'Expense_groupId_fkey',
          columns: ['groupId'],
          references: { schema: 'public', table: 'Group', columns: ['id'] },
          onDelete: 'cascade',
          onUpdate: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'Expense',
        foreignKey: {
          name: 'Expense_paidById_fkey',
          columns: ['paidById'],
          references: { schema: 'public', table: 'Participant', columns: ['id'] },
          onDelete: 'cascade',
          onUpdate: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'Expense',
        foreignKey: {
          name: 'Expense_categoryId_fkey',
          columns: ['categoryId'],
          references: { schema: 'public', table: 'Category', columns: ['id'] },
          onDelete: 'restrict',
          onUpdate: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'ExpenseComment',
        foreignKey: {
          name: 'ExpenseComment_expenseId_fkey',
          columns: ['expenseId'],
          references: { schema: 'public', table: 'Expense', columns: ['id'] },
          onDelete: 'cascade',
          onUpdate: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'ExpenseComment',
        foreignKey: {
          name: 'ExpenseComment_participantId_fkey',
          columns: ['participantId'],
          references: { schema: 'public', table: 'Participant', columns: ['id'] },
          onDelete: 'setNull',
          onUpdate: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'ExpenseDocument',
        foreignKey: {
          name: 'ExpenseDocument_expenseId_fkey',
          columns: ['expenseId'],
          references: { schema: 'public', table: 'Expense', columns: ['id'] },
          onDelete: 'setNull',
          onUpdate: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'ExpensePaidFor',
        foreignKey: {
          name: 'ExpensePaidFor_expenseId_fkey',
          columns: ['expenseId'],
          references: { schema: 'public', table: 'Expense', columns: ['id'] },
          onDelete: 'cascade',
          onUpdate: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'ExpensePaidFor',
        foreignKey: {
          name: 'ExpensePaidFor_participantId_fkey',
          columns: ['participantId'],
          references: { schema: 'public', table: 'Participant', columns: ['id'] },
          onDelete: 'cascade',
          onUpdate: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'ExpensePayer',
        foreignKey: {
          name: 'ExpensePayer_expenseId_fkey',
          columns: ['expenseId'],
          references: { schema: 'public', table: 'Expense', columns: ['id'] },
          onDelete: 'cascade',
          onUpdate: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'ExpensePayer',
        foreignKey: {
          name: 'ExpensePayer_participantId_fkey',
          columns: ['participantId'],
          references: { schema: 'public', table: 'Participant', columns: ['id'] },
          onDelete: 'cascade',
          onUpdate: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'Participant',
        foreignKey: {
          name: 'Participant_groupId_fkey',
          columns: ['groupId'],
          references: { schema: 'public', table: 'Group', columns: ['id'] },
          onDelete: 'cascade',
          onUpdate: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'RecurringExpenseLink',
        foreignKey: {
          name: 'RecurringExpenseLink_currentFrameExpenseId_fkey',
          columns: ['currentFrameExpenseId'],
          references: { schema: 'public', table: 'Expense', columns: ['id'] },
          onDelete: 'cascade',
          onUpdate: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'UserGroup',
        foreignKey: {
          name: 'UserGroup_groupId_fkey',
          columns: ['groupId'],
          references: { schema: 'public', table: 'Group', columns: ['id'] },
          onDelete: 'cascade',
          onUpdate: 'cascade',
        },
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
