import subprocess
import os
from pathlib import Path
from typing import Dict, Any, List
from .. import config

def run_command(command: str) -> str:
    """
    Executes a shell command in the workspace directory and returns its output.
    All commands run with the workspace root as the current working directory.
    """
    try:
        # Run command with a timeout of 30 seconds to prevent hanging
        result = subprocess.run(
            command,
            shell=True,
            cwd=str(config.WORKSPACE_DIR),
            text=True,
            capture_output=True,
            timeout=30,
            env=os.environ.copy()
        )
        output = ""
        if result.stdout:
            output += result.stdout
        if result.stderr:
            output += f"\n[stderr]\n{result.stderr}"
        if not output:
            output = f"Command completed with return code {result.returncode}"
        return output
    except subprocess.TimeoutExpired:
        return "Error: Command timed out after 30 seconds."
    except Exception as e:
        return f"Error running command: {str(e)}"

def read_file(filepath: str) -> str:
    """
    Reads the content of a file located relative to the workspace directory.
    """
    try:
        full_path = (config.WORKSPACE_DIR / filepath).resolve()
        # Security: Prevent directory traversal outside workspace
        if not str(full_path).startswith(str(config.WORKSPACE_DIR)):
            return "Error: Permission denied. Access restricted to workspace directory."
        
        if not full_path.exists():
            return f"Error: File '{filepath}' does not exist."
        
        return full_path.read_text(encoding="utf-8")
    except Exception as e:
        return f"Error reading file: {str(e)}"

def write_file(filepath: str, content: str) -> str:
    """
    Writes or overwrites content to a file located relative to the workspace directory.
    Creates parent directories if they do not exist.
    """
    try:
        full_path = (config.WORKSPACE_DIR / filepath).resolve()
        # Security: Prevent directory traversal outside workspace
        if not str(full_path).startswith(str(config.WORKSPACE_DIR)):
            return "Error: Permission denied. Access restricted to workspace directory."
        
        full_path.parent.mkdir(parents=True, exist_ok=True)
        full_path.write_text(content, encoding="utf-8")
        return f"Successfully wrote to file '{filepath}'."
    except Exception as e:
        return f"Error writing file: {str(e)}"

def list_dir(path: str = ".") -> str:
    """
    Lists the files and directories inside a workspace subfolder.
    """
    try:
        target_dir = (config.WORKSPACE_DIR / path).resolve()
        if not str(target_dir).startswith(str(config.WORKSPACE_DIR)):
            return "Error: Permission denied. Access restricted to workspace directory."
        
        if not target_dir.exists() or not target_dir.is_dir():
            return f"Error: Directory '{path}' does not exist or is not a directory."
        
        items = []
        for item in target_dir.iterdir():
            rel_path = item.relative_to(config.WORKSPACE_DIR)
            type_str = "DIR " if item.is_dir() else "FILE"
            size_str = f"({item.stat().st_size} bytes)" if item.is_file() else ""
            items.append(f"{type_str} - {rel_path} {size_str}")
            
        if not items:
            return f"Directory '{path}' is empty."
        return "\n".join(items)
    except Exception as e:
        return f"Error listing directory: {str(e)}"

def update_memory(file_type: str, content: str) -> str:
    """
    Updates the declarative memory of the agent.
    file_type must be either 'memory' (to update MEMORY.md) or 'user' (to update USER.md).
    """
    if file_type.lower() == "memory":
        try:
            config.MEMORY_FILE.write_text(content, encoding="utf-8")
            return "Successfully updated MEMORY.md."
        except Exception as e:
            return f"Error updating MEMORY.md: {str(e)}"
    elif file_type.lower() == "user":
        try:
            config.USER_FILE.write_text(content, encoding="utf-8")
            return "Successfully updated USER.md."
        except Exception as e:
            return f"Error updating USER.md: {str(e)}"
    else:
        return "Error: file_type must be 'memory' or 'user'."

# Export tool list and a mapping for dynamic execution
tool_list = [run_command, read_file, write_file, list_dir, update_memory]
tool_map = {func.__name__: func for func in tool_list}
