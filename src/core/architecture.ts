// Clean Architecture + Domain Driven Design Implementation

export interface Entity<T> {
  id: T
  createdAt: Date
  updatedAt: Date
}

// Domain Layer
export interface Repository<T extends Entity<any>> {
  findById(id: string): Promise<T | null>
  findAll(): Promise<T[]>
  save(entity: T): Promise<T>
  delete(id: string): Promise<void>
}

// Application Layer
export interface UseCase<Input, Output> {
  execute(input: Input): Promise<Output>
}

// Infrastructure Layer
export interface ExternalService {
  connect(): Promise<void>
  disconnect(): Promise<void>
}

// Presentation Layer
export interface Presenter<T> {
  present(data: T): any
}
