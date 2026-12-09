import { generateId } from 'ai';
import { redirect } from 'next/navigation';
import { connection } from 'next/server';

export default async function Home() {
  // Казваме на Next.js: това се изпълнява при всяка заявка, не при build.
  // Всичко след await е request-time, затова generateId() дава ново ID всеки път.
  await connection();
  redirect(`/chat/${generateId()}`);
}