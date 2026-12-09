const DEFAULT_API_BASE="https://optionguard-api.optionguard-alex.workers.dev";

export const API_BASE=(
  import.meta.env.VITE_API_BASE_URL?.trim()||DEFAULT_API_BASE
).replace(/\/$/,"");

export function apiUrl(path:string):string{
  return API_BASE+path;
}
