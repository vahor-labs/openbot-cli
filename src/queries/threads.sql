SELECT coalesce(legacy_task_id, thread_id) AS threadId, title, archived_at IS NOT NULL AS archived
FROM projection_agent_threads
WHERE agent_id = :agent AND origin = 'agent' AND routine_id IS NULL AND workflow_id IS NULL
ORDER BY updated_at DESC
