export const ALL_PROJECTS_SCOPE = '__all_projects__';

export function normalizeTeamScope(selection = {}) {
  const projectId = String(selection.projectId || ALL_PROJECTS_SCOPE);
  let classId = String(selection.classId || '');
  let classProjectId = String(selection.classProjectId || '');

  if (classId.startsWith('event::')) {
    classProjectId = classId.slice('event::'.length);
    classId = '';
  } else if (classId.includes('::')) {
    [classProjectId, classId] = classId.split('::');
  }

  const allProjects = projectId === ALL_PROJECTS_SCOPE;
  if (!allProjects && !classProjectId) classProjectId = projectId;
  if (!allProjects && classProjectId !== projectId) {
    classId = '';
    classProjectId = projectId;
  }

  return { projectId, allProjects, classId, classProjectId, teamId: String(selection.teamId || '') };
}

export function filterTeamsToScope(teams, selection = {}) {
  const scope = normalizeTeamScope(selection);
  return (Array.isArray(teams) ? teams : []).filter((team) =>
    (scope.allProjects || team.projectId === scope.projectId)
    && (!scope.classId || (team.classId === scope.classId && team.projectId === scope.classProjectId))
    && (!scope.teamId || team.id === scope.teamId)
  );
}
