// Read-only release metadata. Never print/save environment values or bypass credentials.
import fs from 'node:fs'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
const cli = 'C:/Users/Familjedator/AppData/Local/npm-cache/_npx/4926d0e14b8422cc/node_modules/vercel/dist/index.js'
const team = 'team_0Mrj7LMvSEfpbV8y5juQ5IiL'
const project = 'prj_chkSdedE06ppK2PlsqdtOhZfAKpT'
const [mode, id, output] = process.argv.slice(2)
function api(route) {
  try { return JSON.parse(execFileSync(process.execPath, [cli, 'api', route, '--method', 'GET', '--scope', 'sololedger1'], { encoding: 'utf8', windowsHide: true, maxBuffer: 8e6 })) }
  catch { throw Error('Read-only Vercel metadata request failed') }
}
const deployment = d => d && ({ id: d.id ?? d.uid, projectId: d.projectId, name: d.name, url: d.url, readyState: d.readyState ?? d.state, target: d.target, source: d.source, gitSource: d.gitSource, commit: d.meta?.githubCommitSha, branch: d.meta?.githubCommitRef, team: d.team, teamId: d.teamId, environment: d.oidcTokenClaims?.environment, envNames: Array.isArray(d.env) ? d.env.map(e => typeof e === 'string' ? e : e.key) : undefined })
let value
if (mode === 'project') {
  const p = api(`/v9/projects/${project}?teamId=${team}`)
  assert.equal(p.id, project); assert.equal(p.accountId, team)
  value = { id: p.id, name: p.name, accountId: p.accountId, link: p.link && { type: p.link.type, org: p.link.org, repo: p.link.repo, repoId: p.link.repoId, productionBranch: p.link.productionBranch }, targets: { production: deployment(p.targets?.production), preview: deployment(p.targets?.preview) }, envNames: p.env?.map(e => ({ key: e.key, target: e.target, gitBranch: e.gitBranch })) }
} else if (mode === 'deployment') {
  assert(/^dpl_[A-Za-z0-9]+$/.test(id))
  value = deployment(api(`/v13/deployments/${id}?teamId=${team}&withGitRepoInfo=true`))
 } else if (mode === 'aliases') {
  const hosts=['sololedger.vercel.app','sololedger-sololedger1.vercel.app','sololedger-git-main-sololedger1.vercel.app','sololedger-git-staging-sololedger1.vercel.app']
  value=hosts.map(host=>{const a=api('/v4/aliases/'+host+'?teamId='+team);return {host,alias:a.alias,id:a.uid,projectId:a.projectId,deploymentId:a.deployment?.id??a.deploymentId,deploymentUrl:a.deployment?.url}})
} else if (mode === 'list') {
  const p = api(`/v6/deployments?projectId=${project}&teamId=${team}&limit=10`)
  value = { deployments: p.deployments.map(deployment), pagination: p.pagination }
} else throw Error('Use project|deployment|list')
if (output) fs.writeFileSync(output, JSON.stringify(value, null, 2) + '\n')
console.log(JSON.stringify(value))
