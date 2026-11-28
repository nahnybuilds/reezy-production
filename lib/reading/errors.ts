import { PROGRESS_ERROR_COPY } from "./position";

/** Shared, reader-facing error copy for server actions. */
export const GENERIC_ERROR = "Something went wrong. Please try again.";
export const SESSION_ENDED = "Your session ended. Please sign in again.";
export const NEED_NAME = "Add a display name so readers know who wrote this.";

/** Map database errors raised by `log_progress` and the Thought triggers to friendly copy. */
export function messageForDbError(message: string | undefined): string {
  if (!message) return GENERIC_ERROR;
  if (message.includes("copy_page_count_required")) return PROGRESS_ERROR_COPY.copy_pages_needed;
  if (message.includes("page_beyond_copy")) return PROGRESS_ERROR_COPY.past_last_page;
  if (message.includes("invalid_position")) return PROGRESS_ERROR_COPY.enter_a_number;
  if (message.includes("thought_requires_reading_or_finished")) return "Start reading this book to leave a Thought.";
  return GENERIC_ERROR;
}
