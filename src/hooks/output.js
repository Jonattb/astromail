import { getData } from '../schema'

export default function output(key) {
  const data = getData();

  if(!data[key]) {
    console.warn(`Key "${key}" not found in data.`);
  }

  return data[key] || '';
}