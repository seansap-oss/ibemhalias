import { NextResponse } from "next/server";
import { getMockTestAdminClient } from "@/lib/mock-test/server";
import { requireMockAdmin } from "@/lib/mock-test/admin-auth";

export async function GET(){
  if(!(await requireMockAdmin()))return NextResponse.json({error:"Unauthorized"},{status:401});
  const supabase=getMockTestAdminClient();
  const {data,error}=await supabase.from("mock_questions").select("id,question_text,question_type,exam,subject,topic,difficulty,verification_status,created_at").order("created_at",{ascending:false}).limit(250);
  if(error)return NextResponse.json({error:error.message},{status:500});
  return NextResponse.json({questions:data??[]});
}
