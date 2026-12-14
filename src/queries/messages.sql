SELECT m.message_id AS id, coalesce(side.legacy_task_id, m.thread_id) AS threadId, m.created_at AS createdAt,
       m.author, m.status, m.item_type AS itemType, json_extract(m.message_json, '$.text') AS text
FROM projection_thread_messages m JOIN projection_threads t USING (thread_id)
LEFT JOIN projection_agent_threads side ON side.thread_id = m.thread_id
WHERE t.agent_id = :agent
  AND coalesce(side.legacy_task_id, m.thread_id) = coalesce(nullif(:thread, ''), side.legacy_task_id, m.thread_id)
  AND m.thread_id NOT IN (SELECT thread_id FROM projection_channel_contexts)
  AND m.author IN ('user', 'assistant', 'agent')
  AND length(trim(json_extract(m.message_json, '$.text'))) > 0
  AND (:answers = 0 OR (m.author = 'assistant' AND m.status = 'completed'
    AND coalesce(m.item_type, '') NOT IN ('commentary', 'question_prompt', 'plan', 'subagents', 'routine_quiet_answer')))
ORDER BY m.created_at DESC, m.ordinal DESC, m.message_id DESC
LIMIT :count
