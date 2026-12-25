export const MODULE_ID = 'careers' as const;
export { useCrmWebActions } from '../../store/actions/useCrmWebActions';
export { selectPage, dedupedRequest, withTimeout, type PaginatedResult } from '../../core/api';
export * from './mappers/publication';
