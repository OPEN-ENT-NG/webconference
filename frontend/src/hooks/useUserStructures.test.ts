import { renderHook, waitFor } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { mockUserInfo } from '~/mocks/handlers';
import { wrapper } from '~/mocks/render';
import { server } from '~/mocks/server';
import { useUserStructures } from './useUserStructures';

const mockUserStructures = (structures: string[], structureNames: string[]) =>
  server.use(
    http.get('/auth/oauth2/userinfo', () =>
      HttpResponse.json({ ...mockUserInfo, structures, structureNames }),
    ),
  );

describe('useUserStructures', () => {
  test('names the structures of the user and finds them by id', async () => {
    mockUserStructures(
      ['d4c3b2a1', 'e5f6a7b8'],
      ['Fake School', 'Other School'],
    );

    const { result } = renderHook(() => useUserStructures(), { wrapper });

    await waitFor(() => expect(result.current.structures).toHaveLength(2));
    expect(result.current.structures).toEqual([
      { id: 'd4c3b2a1', name: 'Fake School' },
      { id: 'e5f6a7b8', name: 'Other School' },
    ]);
    expect(result.current.hasSeveralStructures).toBe(true);
    expect(result.current.getStructureName('e5f6a7b8')).toBe('Other School');
    expect(result.current.getStructureName(null)).toBeUndefined();
  });

  test('leaves the name of a structure empty when the session does not give it', async () => {
    mockUserStructures(['d4c3b2a1', 'e5f6a7b8'], ['Fake School']);

    const { result } = renderHook(() => useUserStructures(), { wrapper });

    await waitFor(() => expect(result.current.structures).toHaveLength(2));
    expect(result.current.getStructureName('e5f6a7b8')).toBe('');
  });

  test('has no structure before the session is loaded', () => {
    const { result } = renderHook(() => useUserStructures(), { wrapper });

    expect(result.current.structures).toEqual([]);
    expect(result.current.hasSeveralStructures).toBe(false);
  });
});
