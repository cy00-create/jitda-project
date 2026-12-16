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
    (scope.allProjects || String(team.projectId || '') === scope.projectId)
    && (!scope.classId || (String(team.classId || '') === scope.classId && String(team.projectId || '') === scope.classProjectId))
    && (!scope.teamId || String(team.id || '') === scope.teamId)
  );
}

export function canCreateTeamsInScope(project, selectedClass, teamId = '') {
  if (!project || teamId) return false;
  return project.type === 'event' || Boolean(selectedClass?.id);
}

export function groupTeamsByProjectClass(teams, projects = []) {
  const projectById = new Map((Array.isArray(projects) ? projects : []).map((project) => [String(project.id), project]));
  const groups = new Map();
  for (const team of Array.isArray(teams) ? teams : []) {
    const projectId = String(team.projectId || '');
    const project = projectById.get(projectId);
    const classId = String(team.classId || '');
    const className = String(team.className || project?.classes?.find((item) => String(item.id) === classId)?.name || '');
    const groupKey = `${projectId}::${classId || '__project__'}`;
    if (!groups.has(groupKey)) groups.set(groupKey, {
      key: groupKey,
      projectId,
      projectName: String(team.projectName || project?.name || '수업 미분류'),
      projectType: project?.type || team.projectType || 'course',
      classId,
      className: className || (project?.type === 'event' ? '프로젝트 전체 연구팀' : '학급 미지정'),
      teams: []
    });
    groups.get(groupKey).teams.push(team);
  }
  return [...groups.values()];
}
