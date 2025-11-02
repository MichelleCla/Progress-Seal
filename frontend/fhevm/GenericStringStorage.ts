export class GenericStringStorage {
  #getItem: (key: string) => Promise<string | null>;
  #setItem: (key: string, value: string) => Promise<void>;

  constructor(parameters: {
    getItem: (key: string) => Promise<string | null>;
    setItem: (key: string, value: string) => Promise<void>;
  }) {
    this.#getItem = parameters.getItem;
    this.#setItem = parameters.setItem;
  }

  async getItem(key: string): Promise<string | null> {
    return this.#getItem(key);
  }

  async setItem(key: string, value: string): Promise<void> {
    return this.#setItem(key, value);
  }
}


