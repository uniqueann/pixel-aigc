import { describe, expect, it } from 'vitest'
import type { TaskCenterSummary } from '@shared/task-center'
import { taskDestination, taskMatchesTool } from './route'
const sourceId='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', bridgeId='bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'
describe('工作站桥接返回定位', () => {
  it('原工作站任务保留真实工具，并把不透明会话 ID 带回原入口', () => {
    const task={sourceKind:'image_job',sourceId,taskKey:`image_job:${sourceId}`,tool:'smart-edit',origin:{entry:'workstation',tool:'smart-edit',suiteBridgeId:bridgeId}} as TaskCenterSummary
    const destination=taskDestination(task)!
    expect(destination.startsWith('/image-workstation/smart-edit?')).toBe(true)
    const params=new URLSearchParams(destination.split('?')[1])
    expect(params.get('bridgeId')).toBe(bridgeId)
    expect(params.get('task')).toBe(task.taskKey)
    expect([...params.keys()].sort()).toEqual(['bridgeId','task'])
  })
  it('普通工作站任务沿用原路由，不附加其他项目身份', () => {
    expect(taskDestination({sourceKind:'image_job',taskKey:`image_job:${sourceId}`,tool:'smart-edit',origin:{entry:'workstation',tool:'smart-edit'}} as TaskCenterSummary))
      .toBe(`/image-workstation/smart-edit?task=image_job%3A${sourceId}`)
  })
  it('画布任务默认必须同项目；独立恢复放宽项目但仍校验工具和画布来源', () => {
    const task={tool:'text-to-video',origin:{entry:'canvas',tool:'text-to-video',projectId:'旧项目',projectSource:'local',sceneId:'旧场景'}} as TaskCenterSummary
    expect(taskMatchesTool(task,['text-to-video'],'当前项目')).toBe(false)
    expect(taskMatchesTool(task,['text-to-video'],'当前项目',true)).toBe(true)
    expect(taskMatchesTool(task,['text-to-image'],'当前项目',true)).toBe(false)
    expect(taskMatchesTool(task,['text-to-video'],undefined,true)).toBe(false)
    expect(taskMatchesTool({...task,origin:{entry:'workstation',tool:'smart-edit'}} as TaskCenterSummary,['text-to-video'],'当前项目',true)).toBe(false)
  })
})
