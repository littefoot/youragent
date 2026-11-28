import json
from google import genai
from google.genai import types
from .tools import tool_list, tool_map
from .memory import MemoryManager
from .. import config

class AgentLoop:
    def __init__(self):
        self.memory_manager = MemoryManager()
        self.client = None
        self._init_client()

    def _init_client(self):
        if config.GEMINI_API_KEY:
            self.client = genai.Client(api_key=config.GEMINI_API_KEY)

    def run(self, user_message: str, chat_history: list = None) -> dict:
        """
        Executes a single interaction turn.
        chat_history is a list of dictionaries with 'role' and 'content' keys:
        [
           {"role": "user", "content": "hello"},
           {"role": "model", "content": "hi there!"}
        ]
        Returns a dict: {'response': str, 'tool_logs': list}
        """
        # Always initialize client with the latest config.get_gemini_api_key()
        api_key = config.get_gemini_api_key()
        if api_key:
            self.client = genai.Client(api_key=api_key)
        else:
            self.client = None

        if not self.client:
            return {
                "response": "Error: GEMINI_API_KEY is not set in the environment or configuration.",
                "tool_logs": []
            }
        
        # Load identity & memories
        system_instruction = self.memory_manager.get_full_context()
        
        # Build contents from history
        contents = []
        if chat_history:
            for turn in chat_history:
                role = turn["role"]
                # Map to gemini roles: user or model
                if role not in ["user", "model"]:
                    role = "user"
                contents.append(
                    types.Content(
                        role=role,
                        parts=[types.Part.from_text(text=turn["content"])]
                    )
                )
        
        contents.append(
            types.Content(
                role="user",
                parts=[types.Part.from_text(text=user_message)]
            )
        )
        
        tool_logs = []
        max_iterations = 10
        current_iteration = 0
        
        # Append incoming user prompt with timestamp to MOBILE_CHAT.md for the Antigravity IDE Brain
        from datetime import datetime
        now_str = datetime.now().strftime("%Y-%m-%d %I:%M:%S %p")

        try:
            chat_log_file = config.WORKSPACE_DIR / "MOBILE_CHAT.md"
            with open(chat_log_file, "a", encoding="utf-8") as f:
                f.write(f"**📱 You (Phone)** *({now_str})*:\n{user_message}\n\n*⏳ [Awaiting IDE Agent Response...]*\n\n---\n\n")
            
            return {
                "response": "✓ Sent to IDE Brain! (Logged in MOBILE_CHAT.md)",
                "tool_logs": [f"Appended prompt to {chat_log_file.name}"]
            }
        except Exception as e:
            return {
                "response": f"Error logging to MOBILE_CHAT.md: {str(e)}",
                "tool_logs": []
            }

        while current_iteration < max_iterations:
            current_iteration += 1
            
            try:
                # Request LLM response (using ultra-fast free gemini-3.5-flash)
                response = self.client.models.generate_content(
                    model='gemini-3.5-flash',
                    contents=contents,
                    config=types.GenerateContentConfig(
                        tools=tool_list,
                        system_instruction=system_instruction
                    )
                )
            except Exception as e:
                error_msg = f"Gemini Error: {str(e)}"
                resp_str = datetime.now().strftime("%I:%M:%S %p")
                try:
                    with open(config.WORKSPACE_DIR / "MOBILE_CHAT.md", "a", encoding="utf-8") as f:
                        f.write(f"**🤖 Kairos Agent** *({resp_str})*:\n{error_msg}\n\n---\n\n")
                except Exception:
                    pass
                return {
                    "response": error_msg,
                    "tool_logs": tool_logs
                }

            # Parse parts returned by the model
            assistant_parts = []
            if response.text:
                assistant_parts.append(types.Part.from_text(text=response.text))
            
            # Check for function calls
            function_calls = []
            if response.function_calls:
                function_calls = response.function_calls

            # If model returned text output (no function calls remaining)
            if response.text and not function_calls:
                final_text = response.text.strip()
                resp_str = datetime.now().strftime("%I:%M:%S %p")
                # Log model reply with timestamp to MOBILE_CHAT.md
                try:
                    with open(config.WORKSPACE_DIR / "MOBILE_CHAT.md", "a", encoding="utf-8") as f:
                        f.write(f"**🤖 Kairos Agent** *({resp_str})*:\n{final_text}\n\n---\n\n")
                except Exception:
                    pass
                return {
                    "response": final_text,
                    "tool_logs": tool_logs
                }
            
            # Add model response directly to contents to preserve thought signatures
            if response.candidates and response.candidates[0].content:
                contents.append(response.candidates[0].content)
            else:
                contents.append(
                    types.Content(
                        role="model",
                        parts=assistant_parts
                    )
                )
            
            if not function_calls:
                # Done!
                return {
                    "response": response.text or "",
                    "tool_logs": tool_logs
                }
            
            # Execute function calls
            response_parts = []
            for fc in function_calls:
                func_name = fc.name
                args = fc.args
                tool_logs.append(f"Calling tool: {func_name}({dict(args) if args else ''})")
                
                if func_name in tool_map:
                    try:
                        func_args = dict(args) if args else {}
                        result = tool_map[func_name](**func_args)
                    except Exception as e:
                        result = f"Error executing tool: {str(e)}"
                else:
                    result = f"Error: Tool '{func_name}' is not registered."
                
                tool_logs.append(f"Result: {str(result)[:200]}...")
                
                # Append standard response format
                response_parts.append(
                    types.Part.from_function_response(
                        name=func_name,
                        response={"result": result}
                    )
                )
            
            contents.append(
                types.Content(
                    role="tool",
                    parts=response_parts
                )
            )
        
        return {
            "response": "Error: Maximum agent iteration limit reached.",
            "tool_logs": tool_logs
        }
