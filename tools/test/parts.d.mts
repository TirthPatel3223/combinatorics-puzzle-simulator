export interface Task {
  name: string;
  type: string;
  tasks?: Task[];
}
export interface PartOfFile {
  name: string;
  task: Task;
}
export function unitsOf(file: { tasks: Task[] }, together: (suite: Task, name: string) => boolean): PartOfFile[];
export function unitsOfPart<T extends { name: string }>(units: readonly T[], part: number, of: number, times?: Record<string, number>): Set<T>;
